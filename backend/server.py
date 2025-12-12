from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import RedirectResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import secrets
from email_service import email_service
from amex_service import amex_service
from scheduler import start_scheduler, stop_scheduler

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: str
    name: str
    created_at: str

class AuthResponse(BaseModel):
    token: str
    user: User

class CouponEntryCreate(BaseModel):
    description: str
    expiry_date: str
    amount: float
    link: Optional[str] = None
    used: bool = False

class CouponEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    description: str
    expiry_date: str
    amount: float
    link: Optional[str] = None
    used: bool = False
    used_date: Optional[str] = None
    created_at: str

class CouponCreate(BaseModel):
    credit_card_name: Optional[str] = None
    card_name: str
    category: str
    usage_limits: Optional[str] = None
    terms: Optional[str] = None
    entries: List[CouponEntryCreate] = []

class Coupon(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_email: str
    credit_card_name: Optional[str] = None
    card_name: str
    category: str
    usage_limits: Optional[str] = None
    terms: Optional[str] = None
    entries: List[CouponEntry] = []
    created_at: str

class CouponUpdate(BaseModel):
    credit_card_name: Optional[str] = None
    card_name: Optional[str] = None
    category: Optional[str] = None
    usage_limits: Optional[str] = None
    terms: Optional[str] = None

class AmexOffer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_email: str
    amex_offer_id: str
    title: str
    description: str
    offer_type: str
    value: float
    expiration_date: str
    terms: str
    synced_at: str
    card_type: str

# Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(email: str) -> str:
    expiration = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    payload = {
        'email': email,
        'exp': expiration
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def generate_reset_token() -> str:
    """Generate a secure random token for password reset"""
    return secrets.token_urlsafe(32)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        email = payload.get('email')
        if not email:
            raise HTTPException(status_code=401, detail='Invalid token')
        return email
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail='Token expired')
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail='Invalid token')

# Auth Routes
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(user_data: UserRegister):
    existing_user = await db.users.find_one({'email': user_data.email}, {'_id': 0})
    if existing_user:
        raise HTTPException(status_code=400, detail='Email already registered')
    
    user_doc = {
        'email': user_data.email,
        'password': hash_password(user_data.password),
        'name': user_data.name,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    token = create_token(user_data.email)
    user = User(email=user_data.email, name=user_data.name, created_at=user_doc['created_at'])
    
    return AuthResponse(token=token, user=user)

@api_router.post("/auth/login", response_model=AuthResponse)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({'email': credentials.email}, {'_id': 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail='Invalid credentials')
    
    if not verify_password(credentials.password, user_doc['password']):
        raise HTTPException(status_code=401, detail='Invalid credentials')
    
    token = create_token(credentials.email)
    user = User(email=user_doc['email'], name=user_doc['name'], created_at=user_doc['created_at'])
    
    return AuthResponse(token=token, user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(email: str = Depends(get_current_user)):
    user_doc = await db.users.find_one({'email': email}, {'_id': 0, 'password': 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail='User not found')
    return User(**user_doc)

@api_router.post("/auth/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    user_doc = await db.users.find_one({'email': request.email}, {'_id': 0})
    if not user_doc:
        return {'message': 'If the email exists, a reset link will be sent'}
    
    reset_token = generate_reset_token()
    expiration = datetime.now(timezone.utc) + timedelta(hours=1)
    
    await db.password_resets.insert_one({
        'email': request.email,
        'token': reset_token,
        'expires_at': expiration.isoformat(),
        'used': False
    })
    
    email_service.send_password_reset_email(request.email, reset_token, user_doc['name'])
    
    return {'message': 'If the email exists, a reset link will be sent'}

@api_router.post("/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    reset_doc = await db.password_resets.find_one({
        'token': request.token,
        'used': False
    }, {'_id': 0})
    
    if not reset_doc:
        raise HTTPException(status_code=400, detail='Invalid or expired reset token')
    
    expiration = datetime.fromisoformat(reset_doc['expires_at'])
    if datetime.now(timezone.utc) > expiration:
        raise HTTPException(status_code=400, detail='Reset token has expired')
    
    new_password_hash = hash_password(request.new_password)
    await db.users.update_one(
        {'email': reset_doc['email']},
        {'$set': {'password': new_password_hash}}
    )
    
    await db.password_resets.update_one(
        {'token': request.token},
        {'$set': {'used': True}}
    )
    
    return {'message': 'Password reset successfully'}

# Amex OAuth Routes
@api_router.get("/amex/connect")
async def connect_amex(email: str = Depends(get_current_user)):
    """Initiate Amex OAuth flow"""
    state = secrets.token_urlsafe(32)
    
    # Store state for verification
    await db.oauth_states.insert_one({
        'state': state,
        'user_email': email,
        'created_at': datetime.now(timezone.utc).isoformat(),
        'expires_at': (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    })
    
    auth_url = amex_service.get_authorization_url(state)
    return {'authorization_url': auth_url}

@api_router.get("/amex/callback")
async def amex_callback(code: str = Query(...), state: str = Query(...)):
    """Handle Amex OAuth callback"""
    # Verify state
    state_doc = await db.oauth_states.find_one({'state': state}, {'_id': 0})
    if not state_doc:
        raise HTTPException(status_code=400, detail='Invalid state parameter')
    
    # Check expiration
    expires_at = datetime.fromisoformat(state_doc['expires_at'])
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=400, detail='State expired')
    
    user_email = state_doc['user_email']
    
    # Exchange code for tokens
    token_response = await amex_service.exchange_code_for_tokens(code)
    if not token_response:
        raise HTTPException(status_code=400, detail='Failed to exchange code for tokens')
    
    access_token = token_response.get('access_token')
    refresh_token = token_response.get('refresh_token')
    expires_in = token_response.get('expires_in', 3600)
    
    # Update user with Amex tokens
    await db.users.update_one(
        {'email': user_email},
        {'$set': {
            'amex_access_token': access_token,
            'amex_refresh_token': refresh_token,
            'amex_token_expires_at': (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat(),
            'amex_connected_at': datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Fetch initial benefits
    benefits = await amex_service.fetch_card_benefits(access_token)
    
    # Store benefits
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
    
    # Delete used state
    await db.oauth_states.delete_one({'state': state})
    
    # Redirect back to frontend dashboard
    frontend_url = os.environ.get('REACT_APP_BACKEND_URL', '').replace('/api', '')
    if not frontend_url:
        frontend_url = 'https://deal-expire-manager.preview.emergentagent.com'
    
    return RedirectResponse(url=f"{frontend_url}/dashboard?amex_connected=true")

@api_router.get("/amex/offers")
async def get_amex_offers(email: str = Depends(get_current_user)):
    """Get user's Amex offers"""
    offers = await db.amex_offers.find({'user_email': email}, {'_id': 0}).to_list(1000)
    return offers

@api_router.post("/amex/sync")
async def sync_amex_offers(email: str = Depends(get_current_user)):
    """Manually trigger Amex offer sync"""
    user = await db.users.find_one({'email': email}, {'_id': 0})
    
    if not user or not user.get('amex_access_token'):
        raise HTTPException(status_code=400, detail='Amex account not connected')
    
    access_token = user.get('amex_access_token')
    token_expires = user.get('amex_token_expires_at')
    
    # Refresh token if needed
    if token_expires:
        expiry_time = datetime.fromisoformat(token_expires)
        if datetime.now(timezone.utc) >= expiry_time:
            refresh_token = user.get('amex_refresh_token')
            if refresh_token:
                token_response = await amex_service.refresh_access_token(refresh_token)
                if token_response:
                    access_token = token_response.get('access_token')
                    expires_in = token_response.get('expires_in', 3600)
                    
                    await db.users.update_one(
                        {'email': email},
                        {'$set': {
                            'amex_access_token': access_token,
                            'amex_token_expires_at': (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()
                        }}
                    )
    
    # Fetch benefits
    benefits = await amex_service.fetch_card_benefits(access_token)
    
    # Delete old offers
    await db.amex_offers.delete_many({'user_email': email})
    
    # Store new benefits
    for benefit in benefits:
        offer_doc = {
            'user_email': email,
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
    
    return {'message': 'Offers synced successfully', 'count': len(benefits)}

@api_router.get("/amex/status")
async def get_amex_status(email: str = Depends(get_current_user)):
    """Check if user has connected Amex account"""
    user = await db.users.find_one({'email': email}, {'_id': 0})
    
    if not user:
        return {'connected': False}
    
    connected = bool(user.get('amex_access_token'))
    connected_at = user.get('amex_connected_at')
    
    return {
        'connected': connected,
        'connected_at': connected_at,
        'card_type': 'Amex Platinum' if connected else None
    }

@api_router.post("/amex/disconnect")
async def disconnect_amex(email: str = Depends(get_current_user)):
    """Disconnect Amex account"""
    # Remove Amex tokens
    await db.users.update_one(
        {'email': email},
        {'$unset': {
            'amex_access_token': '',
            'amex_refresh_token': '',
            'amex_token_expires_at': '',
            'amex_connected_at': ''
        }}
    )
    
    # Delete all Amex offers
    await db.amex_offers.delete_many({'user_email': email})
    
    return {'message': 'Amex account disconnected'}

# Email Reminder Route
@api_router.post("/reminders/send-now")
async def send_reminders_now(email: str = Depends(get_current_user)):
    """Manually trigger expiring coupons reminder email"""
    from email_reminders import email_reminder_service
    
    # Calculate date 30 days from now
    thirty_days_from_now = datetime.now(timezone.utc) + timedelta(days=30)
    
    # Find all coupons expiring in the next 30 days
    coupons = await db.coupons.find({}, {'_id': 0}).to_list(1000)
    
    expiring_entries = []
    
    for coupon in coupons:
        entries = coupon.get('entries', [])
        for entry in entries:
            try:
                expiry_date = datetime.fromisoformat(entry['expiry_date'])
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
        email_reminder_service.send_expiring_coupons_reminder(expiring_entries)
        return {'message': f'Reminder sent for {len(expiring_entries)} expiring coupons', 'count': len(expiring_entries)}
    else:
        return {'message': 'No expiring coupons found', 'count': 0}

# Coupon Routes
@api_router.post("/coupons", response_model=Coupon)
async def create_coupon(coupon_data: CouponCreate, email: str = Depends(get_current_user)):
    import uuid
    
    # Create entries with unique IDs
    entries_with_ids = [
        {
            'id': str(uuid.uuid4()),
            **entry.model_dump(),
            'created_at': datetime.now(timezone.utc).isoformat()
        }
        for entry in coupon_data.entries
    ]
    
    coupon_doc = {
        'id': str(uuid.uuid4()),
        'user_email': email,
        'card_name': coupon_data.card_name,
        'category': coupon_data.category,
        'usage_limits': coupon_data.usage_limits,
        'terms': coupon_data.terms,
        'entries': entries_with_ids,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.coupons.insert_one(coupon_doc)
    return Coupon(**coupon_doc)

@api_router.get("/coupons", response_model=List[Coupon])
async def get_coupons(email: str = Depends(get_current_user)):
    coupons = await db.coupons.find({'user_email': email}, {'_id': 0}).to_list(1000)
    return [Coupon(**coupon) for coupon in coupons]

@api_router.get("/coupons/{coupon_id}", response_model=Coupon)
async def get_coupon(coupon_id: str, email: str = Depends(get_current_user)):
    coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    return Coupon(**coupon)

@api_router.put("/coupons/{coupon_id}", response_model=Coupon)
async def update_coupon(coupon_id: str, coupon_data: CouponUpdate, email: str = Depends(get_current_user)):
    existing_coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not existing_coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    
    update_data = {k: v for k, v in coupon_data.model_dump().items() if v is not None}
    if update_data:
        await db.coupons.update_one({'id': coupon_id}, {'$set': update_data})
    
    updated_coupon = await db.coupons.find_one({'id': coupon_id}, {'_id': 0})
    return Coupon(**updated_coupon)

@api_router.delete("/coupons/{coupon_id}")
async def delete_coupon(coupon_id: str, email: str = Depends(get_current_user)):
    result = await db.coupons.delete_one({'id': coupon_id, 'user_email': email})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Coupon not found')
    return {'message': 'Coupon deleted successfully'}

# Coupon Entry Routes
@api_router.post("/coupons/{coupon_id}/entries", response_model=CouponEntry)
async def add_coupon_entry(coupon_id: str, entry_data: CouponEntryCreate, email: str = Depends(get_current_user)):
    import uuid
    
    coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    
    new_entry = {
        'id': str(uuid.uuid4()),
        **entry_data.model_dump(),
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    
    await db.coupons.update_one(
        {'id': coupon_id},
        {'$push': {'entries': new_entry}}
    )
    
    return CouponEntry(**new_entry)

@api_router.put("/coupons/{coupon_id}/entries/{entry_id}", response_model=CouponEntry)
async def update_coupon_entry(coupon_id: str, entry_id: str, entry_data: CouponEntryCreate, email: str = Depends(get_current_user)):
    coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    
    # Update the specific entry
    result = await db.coupons.update_one(
        {'id': coupon_id, 'entries.id': entry_id},
        {'$set': {
            'entries.$.description': entry_data.description,
            'entries.$.expiry_date': entry_data.expiry_date,
            'entries.$.amount': entry_data.amount
        }}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail='Entry not found')
    
    # Fetch updated coupon and find the entry
    updated_coupon = await db.coupons.find_one({'id': coupon_id}, {'_id': 0})
    updated_entry = next((e for e in updated_coupon['entries'] if e['id'] == entry_id), None)
    
    return CouponEntry(**updated_entry)

@api_router.delete("/coupons/{coupon_id}/entries/{entry_id}")
async def delete_coupon_entry(coupon_id: str, entry_id: str, email: str = Depends(get_current_user)):
    coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    
    result = await db.coupons.update_one(
        {'id': coupon_id},
        {'$pull': {'entries': {'id': entry_id}}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail='Entry not found')
    
    return {'message': 'Entry deleted successfully'}

@api_router.patch("/coupons/{coupon_id}/entries/{entry_id}/toggle-used")
async def toggle_entry_used(coupon_id: str, entry_id: str, email: str = Depends(get_current_user)):
    """Toggle the used status of a coupon entry"""
    coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    
    # Find the entry
    entry = next((e for e in coupon.get('entries', []) if e['id'] == entry_id), None)
    if not entry:
        raise HTTPException(status_code=404, detail='Entry not found')
    
    # Toggle used status
    new_used_status = not entry.get('used', False)
    used_date = datetime.now(timezone.utc).isoformat() if new_used_status else None
    
    # Update the entry
    result = await db.coupons.update_one(
        {'id': coupon_id, 'entries.id': entry_id},
        {'$set': {
            'entries.$.used': new_used_status,
            'entries.$.used_date': used_date
        }}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail='Failed to update entry')
    
    # Fetch updated entry
    updated_coupon = await db.coupons.find_one({'id': coupon_id}, {'_id': 0})
    updated_entry = next((e for e in updated_coupon['entries'] if e['id'] == entry_id), None)
    
    return CouponEntry(**updated_entry)

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    """Start background scheduler on app startup"""
    start_scheduler()
    logger.info("Application started with scheduler")

@app.on_event("shutdown")
async def shutdown_db_client():
    """Cleanup on app shutdown"""
    stop_scheduler()
    client.close()
    logger.info("Application shutdown complete")