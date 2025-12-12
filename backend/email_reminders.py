from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
import os
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Dict

logger = logging.getLogger(__name__)

ADMIN_EMAIL = "srengaram@gmail.com"

class EmailReminderService:
    def __init__(self):
        self.api_key = os.environ.get('SENDGRID_API_KEY')
        self.sender_email = os.environ.get('SENDER_EMAIL', 'noreply@coupontracker.com')
        self.client = None
        if self.api_key:
            self.client = SendGridAPIClient(self.api_key)
    
    def send_expiring_coupons_reminder(self, expiring_coupons: List[Dict]) -> bool:
        """Send reminder email for coupons expiring within 30 days"""
        if not self.client:
            logger.warning(f"SendGrid not configured. Would send reminder to {ADMIN_EMAIL}")
            logger.info(f"Expiring coupons: {len(expiring_coupons)}")
            for coupon in expiring_coupons:
                logger.info(f"- {coupon.get('card_name')} - {coupon.get('description')}: ${coupon.get('amount')} expires {coupon.get('expiry_date')}")
            return True
        
        if not expiring_coupons:
            logger.info("No expiring coupons to send reminder for")
            return True
        
        # Group by urgency
        urgent = []  # Expires in <= 7 days
        soon = []    # Expires in 8-30 days
        
        now = datetime.now(timezone.utc)
        for coupon in expiring_coupons:
            expiry = datetime.fromisoformat(coupon['expiry_date'])
            days_left = (expiry - now).days
            
            if days_left <= 7:
                urgent.append({**coupon, 'days_left': days_left})
            else:
                soon.append({**coupon, 'days_left': days_left})
        
        # Build HTML email
        html_content = self._build_reminder_email(urgent, soon)
        
        try:
            message = Mail(
                from_email=self.sender_email,
                to_emails=ADMIN_EMAIL,
                subject=f'🔔 Coupon Reminder: {len(urgent)} Urgent, {len(soon)} Expiring Soon',
                html_content=html_content
            )
            
            response = self.client.send(message)
            logger.info(f"Reminder email sent to {ADMIN_EMAIL}. Status: {response.status_code}")
            return response.status_code == 202
        except Exception as e:
            logger.error(f"Failed to send reminder email: {str(e)}")
            return False
    
    def _build_reminder_email(self, urgent: List[Dict], soon: List[Dict]) -> str:
        """Build HTML email content"""
        urgent_html = ""
        if urgent:
            urgent_html = f"""
            <div style="background-color: #FEE2E2; border-left: 4px solid #DC2626; padding: 20px; margin-bottom: 20px; border-radius: 8px;">
                <h2 style="color: #991B1B; margin-top: 0;">🚨 URGENT - Expiring This Week ({len(urgent)})</h2>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background-color: #FCA5A5; color: #7F1D1D;">
                            <th style="padding: 10px; text-align: left;">Card</th>
                            <th style="padding: 10px; text-align: left;">Description</th>
                            <th style="padding: 10px; text-align: right;">Value</th>
                            <th style="padding: 10px; text-align: center;">Days Left</th>
                            <th style="padding: 10px; text-align: center;">Link</th>
                        </tr>
                    </thead>
                    <tbody>
            """
            for item in urgent:
                link_html = ""
                if item.get('link'):
                    link_html = f'<a href="{item["link"]}" style="color: #DC2626; text-decoration: underline;">Open</a>'
                else:
                    link_html = "-"
                
                urgent_html += f"""
                        <tr style="background-color: white; border-bottom: 1px solid #FCA5A5;">
                            <td style="padding: 10px;">{item.get('card_name', 'N/A')}</td>
                            <td style="padding: 10px;">{item.get('description', 'N/A')}</td>
                            <td style="padding: 10px; text-align: right; font-weight: bold;">${item.get('amount', 0):.2f}</td>
                            <td style="padding: 10px; text-align: center; color: #DC2626; font-weight: bold;">{item['days_left']} days</td>
                            <td style="padding: 10px; text-align: center;">{link_html}</td>
                        </tr>
                """
            urgent_html += """
                    </tbody>
                </table>
            </div>
            """
        
        soon_html = ""
        if soon:
            soon_html = f"""
            <div style="background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 20px; margin-bottom: 20px; border-radius: 8px;">
                <h2 style="color: #92400E; margin-top: 0;">⚠️ EXPIRING SOON - Next 30 Days ({len(soon)})</h2>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background-color: #FCD34D; color: #78350F;">
                            <th style="padding: 10px; text-align: left;">Card</th>
                            <th style="padding: 10px; text-align: left;">Description</th>
                            <th style="padding: 10px; text-align: right;">Value</th>
                            <th style="padding: 10px; text-align: center;">Days Left</th>
                            <th style="padding: 10px; text-align: center;">Link</th>
                        </tr>
                    </thead>
                    <tbody>
            """
            for item in soon:
                link_html = ""
                if item.get('link'):
                    link_html = f'<a href="{item["link"]}" style="color: #F59E0B; text-decoration: underline;">Open</a>'
                else:
                    link_html = "-"
                
                soon_html += f"""
                        <tr style="background-color: white; border-bottom: 1px solid #FCD34D;">
                            <td style="padding: 10px;">{item.get('card_name', 'N/A')}</td>
                            <td style="padding: 10px;">{item.get('description', 'N/A')}</td>
                            <td style="padding: 10px; text-align: right; font-weight: bold;">${item.get('amount', 0):.2f}</td>
                            <td style="padding: 10px; text-align: center; color: #F59E0B; font-weight: bold;">{item['days_left']} days</td>
                            <td style="padding: 10px; text-align: center;">{link_html}</td>
                        </tr>
                """
            soon_html += """
                    </tbody>
                </table>
            </div>
            """
        
        total_value = sum(item.get('amount', 0) for item in urgent + soon)
        
        return f"""
        <html>
            <body style="font-family: 'Public Sans', -apple-system, BlinkMacSystemFont, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; background-color: #F9F9F7;">
                <div style="background-color: #1A4D2E; padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
                    <h1 style="color: white; margin: 0;">💳 Rewards Expiry Reminder</h1>
                    <p style="color: #E6EFE9; margin: 10px 0 0 0;">Don't let these benefits go to waste!</p>
                </div>
                
                <div style="background-color: white; padding: 30px; border-radius: 0 0 12px 12px;">
                    <p style="color: #666666; font-size: 16px; line-height: 1.6;">
                        Hi Admin,
                    </p>
                    <p style="color: #666666; font-size: 16px; line-height: 1.6;">
                        You have <strong>{len(urgent) + len(soon)} rewards</strong> expiring within the next 30 days, 
                        with a total value of <strong style="color: #1A4D2E; font-size: 20px;">${total_value:.2f}</strong>.
                    </p>
                    
                    {urgent_html}
                    {soon_html}
                    
                    <div style="margin-top: 30px; padding: 20px; background-color: #F3F4F6; border-radius: 8px; text-align: center;">
                        <p style="color: #666666; margin: 0 0 15px 0;">View all your coupons in the dashboard:</p>
                        <a href="https://deal-expire-manager.preview.emergentagent.com/dashboard" 
                           style="display: inline-block; background-color: #1A4D2E; color: white; padding: 12px 30px; 
                                  text-decoration: none; border-radius: 50px; font-weight: 600;">
                            Go to Dashboard
                        </a>
                    </div>
                    
                    <hr style="border: none; border-top: 1px solid #E0E0E0; margin: 30px 0;">
                    <p style="color: #999999; font-size: 12px; text-align: center;">
                        © 2024 Coupon Tracker. This is an automated reminder email.
                    </p>
                </div>
            </body>
        </html>
        """

email_reminder_service = EmailReminderService()
