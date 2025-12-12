from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from datetime import datetime, timezone, timedelta
import logging
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from email_reminders import email_reminder_service

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()

async def sync_all_amex_offers():
    """Background task to sync Amex offers for all connected users"""
    logger.info(f"Starting Amex offer sync at {datetime.now(timezone.utc)}")
    
    try:
        from amex_service import amex_service
        
        # Connect to MongoDB
        mongo_url = os.environ['MONGO_URL']
        client = AsyncIOMotorClient(mongo_url)
        db = client[os.environ['DB_NAME']]
        
        # Find all users with Amex tokens
        users_cursor = db.users.find({'amex_access_token': {'$exists': True, '$ne': None}}, {'_id': 0})
        users = await users_cursor.to_list(length=1000)
        
        logger.info(f"Found {len(users)} users with Amex connections")
        
        for user in users:
            try:
                user_email = user.get('email')
                access_token = user.get('amex_access_token')
                refresh_token = user.get('amex_refresh_token')
                token_expires = user.get('amex_token_expires_at')
                
                # Check if token needs refresh
                if token_expires:
                    expiry_time = datetime.fromisoformat(token_expires)
                    if datetime.now(timezone.utc) >= expiry_time and refresh_token:
                        logger.info(f"Refreshing token for user {user_email}")
                        token_response = await amex_service.refresh_access_token(refresh_token)
                        if token_response:
                            access_token = token_response.get('access_token')
                            expires_in = token_response.get('expires_in', 3600)
                            
                            # Update user tokens
                            await db.users.update_one(
                                {'email': user_email},
                                {'$set': {
                                    'amex_access_token': access_token,
                                    'amex_token_expires_at': (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()
                                }}
                            )
                
                # Fetch benefits
                benefits = await amex_service.fetch_card_benefits(access_token)
                
                if benefits:
                    # Delete existing Amex offers for this user
                    await db.amex_offers.delete_many({'user_email': user_email})
                    
                    # Insert new offers
                    for benefit in benefits:
                        offer_doc = {
                            'user_email': user_email,
                            'amex_offer_id': benefit.get('id'),
                            'title': benefit.get('title'),
                            'description': benefit.get('description'),
                            'offer_type': benefit.get('type'),
                            'value': float(benefit.get('value', 0)),
                            'expiration_date': benefit.get('expiration'),
                            'terms': benefit.get('terms'),
                            'synced_at': datetime.now(timezone.utc).isoformat(),
                            'card_type': 'Amex Platinum'
                        }
                        await db.amex_offers.insert_one(offer_doc)
                    
                    logger.info(f"Synced {len(benefits)} offers for user {user_email}")
            except Exception as e:
                logger.error(f"Error syncing for user {user.get('email')}: {str(e)}")
        
        logger.info("Amex offer sync completed")
    except Exception as e:
        logger.error(f"Error in sync_all_amex_offers: {str(e)}")

async def send_expiring_coupons_reminder():
    """Send email reminders for coupons expiring within 30 days"""
    logger.info(f"Starting expiring coupons reminder at {datetime.now(timezone.utc)}")
    
    try:
        # Connect to MongoDB
        mongo_url = os.environ['MONGO_URL']
        client = AsyncIOMotorClient(mongo_url)
        db = client[os.environ['DB_NAME']]
        
        # Calculate date 30 days from now
        thirty_days_from_now = datetime.now(timezone.utc) + timedelta(days=30)
        
        # Find all coupons expiring in the next 30 days
        coupons_cursor = db.coupons.find({}, {'_id': 0})
        all_coupons = await coupons_cursor.to_list(length=1000)
        
        expiring_entries = []
        
        for coupon in all_coupons:
            entries = coupon.get('entries', [])
            for entry in entries:
                try:
                    expiry_date = datetime.fromisoformat(entry['expiry_date'])
                    # Check if expires within next 30 days and hasn't expired yet
                    if datetime.now(timezone.utc) < expiry_date <= thirty_days_from_now:
                        expiring_entries.append({
                            'card_name': coupon.get('card_name'),
                            'description': entry.get('description'),
                            'amount': entry.get('amount'),
                            'expiry_date': entry.get('expiry_date'),
                            'link': entry.get('link'),
                            'category': coupon.get('category')
                        })
                except Exception as e:
                    logger.error(f"Error processing entry: {str(e)}")
        
        if expiring_entries:
            logger.info(f"Found {len(expiring_entries)} expiring coupons")
            email_reminder_service.send_expiring_coupons_reminder(expiring_entries)
        else:
            logger.info("No expiring coupons found")
            
    except Exception as e:
        logger.error(f"Error in send_expiring_coupons_reminder: {str(e)}")

def start_scheduler():
    """Start the background scheduler"""
    # Schedule daily Amex sync at midnight UTC
    scheduler.add_job(
        sync_all_amex_offers,
        CronTrigger(hour=0, minute=0),
        id='daily_amex_sync',
        replace_existing=True
    )
    
    # Schedule daily expiring coupons reminder at 9 AM UTC
    scheduler.add_job(
        send_expiring_coupons_reminder,
        CronTrigger(hour=9, minute=0),
        id='daily_expiring_reminder',
        replace_existing=True
    )
    
    # Run Amex sync on startup
    scheduler.add_job(
        sync_all_amex_offers,
        'date',
        run_date=datetime.now(timezone.utc) + timedelta(seconds=10),
        id='startup_amex_sync'
    )
    
    # Run reminder check on startup (for testing)
    scheduler.add_job(
        send_expiring_coupons_reminder,
        'date',
        run_date=datetime.now(timezone.utc) + timedelta(seconds=15),
        id='startup_reminder_check'
    )
    
    scheduler.start()
    logger.info("Scheduler started with Amex sync and email reminders")

def stop_scheduler():
    """Stop the background scheduler"""
    scheduler.shutdown()
    logger.info("Scheduler stopped")