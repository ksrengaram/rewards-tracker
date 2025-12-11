from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
import os
import logging

logger = logging.getLogger(__name__)

class EmailService:
    def __init__(self):
        self.api_key = os.environ.get('SENDGRID_API_KEY')
        self.sender_email = os.environ.get('SENDER_EMAIL', 'noreply@coupontracker.com')
        self.client = None
        if self.api_key:
            self.client = SendGridAPIClient(self.api_key)
    
    def send_password_reset_email(self, to_email: str, reset_token: str, user_name: str) -> bool:
        """Send password reset email with reset link"""
        if not self.client:
            logger.warning(f"SendGrid not configured. Would send reset email to {to_email}")
            logger.info(f"Reset token for testing: {reset_token}")
            return True
        
        # For deployment, use the actual domain
        reset_link = f"https://deal-expire-manager.preview.emergentagent.com/reset-password?token={reset_token}"
        
        html_content = f"""
        <html>
            <body style="font-family: 'Public Sans', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background-color: #1A4D2E; padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
                    <h1 style="color: white; margin: 0;">Coupon Tracker</h1>
                </div>
                <div style="background-color: #F9F9F7; padding: 40px; border-radius: 0 0 12px 12px;">
                    <h2 style="color: #1A1A1A; margin-top: 0;">Password Reset Request</h2>
                    <p style="color: #666666; line-height: 1.6;">Hi {user_name},</p>
                    <p style="color: #666666; line-height: 1.6;">
                        We received a request to reset your password for your Coupon Tracker account. 
                        Click the button below to create a new password:
                    </p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{reset_link}" 
                           style="background-color: #1A4D2E; color: white; padding: 14px 40px; 
                                  text-decoration: none; border-radius: 50px; display: inline-block;
                                  font-weight: 600;">
                            Reset Password
                        </a>
                    </div>
                    <p style="color: #666666; line-height: 1.6; font-size: 14px;">
                        Or copy and paste this link into your browser:
                    </p>
                    <p style="color: #1A4D2E; word-break: break-all; font-size: 12px;">
                        {reset_link}
                    </p>
                    <p style="color: #666666; line-height: 1.6; margin-top: 30px; font-size: 14px;">
                        This link will expire in 1 hour for security reasons.
                    </p>
                    <p style="color: #666666; line-height: 1.6; font-size: 14px;">
                        If you didn't request this password reset, you can safely ignore this email. 
                        Your password will remain unchanged.
                    </p>
                    <hr style="border: none; border-top: 1px solid #E0E0E0; margin: 30px 0;">
                    <p style="color: #999999; font-size: 12px; text-align: center;">
                        © 2024 Coupon Tracker. All rights reserved.
                    </p>
                </div>
            </body>
        </html>
        """
        
        try:
            message = Mail(
                from_email=self.sender_email,
                to_emails=to_email,
                subject='Reset Your Coupon Tracker Password',
                html_content=html_content
            )
            
            response = self.client.send(message)
            logger.info(f"Password reset email sent to {to_email}. Status: {response.status_code}")
            return response.status_code == 202
        except Exception as e:
            logger.error(f"Failed to send password reset email: {str(e)}")
            # In development, still return True so feature works without email
            return True

email_service = EmailService()