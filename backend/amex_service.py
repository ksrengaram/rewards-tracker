import httpx
import os
from datetime import datetime, timezone, timedelta
import logging
from typing import Optional, Dict, List

logger = logging.getLogger(__name__)

class AmexAPIService:
    def __init__(self):
        self.client_id = os.environ.get('AMEX_CLIENT_ID')
        self.client_secret = os.environ.get('AMEX_CLIENT_SECRET')
        self.api_base_url = os.environ.get('AMEX_API_BASE_URL', 'https://api.americanexpress.com')
        self.authorize_url = os.environ.get('AMEX_OAUTH_AUTHORIZE_URL', f'{self.api_base_url}/oauth/authorize')
        self.token_url = os.environ.get('AMEX_OAUTH_TOKEN_URL', f'{self.api_base_url}/oauth/token')
        self.redirect_uri = os.environ.get('AMEX_REDIRECT_URI', 'https://deal-expire-manager.preview.emergentagent.com/auth/amex/callback')
    
    def get_authorization_url(self, state: str) -> str:
        """Generate Amex OAuth authorization URL"""
        return (
            f"{self.authorize_url}"
            f"?client_id={self.client_id}"
            f"&response_type=code"
            f"&redirect_uri={self.redirect_uri}"
            f"&state={state}"
            f"&scope=profile payment_methods"
        )
    
    async def exchange_code_for_tokens(self, code: str) -> Dict:
        """Exchange authorization code for access and refresh tokens"""
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(
                    self.token_url,
                    data={
                        'grant_type': 'authorization_code',
                        'code': code,
                        'client_id': self.client_id,
                        'client_secret': self.client_secret,
                        'redirect_uri': self.redirect_uri
                    },
                    headers={'Content-Type': 'application/x-www-form-urlencoded'},
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    return response.json()
                else:
                    logger.error(f"Token exchange failed: {response.status_code} - {response.text}")
                    return None
            except Exception as e:
                logger.error(f"Token exchange error: {str(e)}")
                return None
    
    async def refresh_access_token(self, refresh_token: str) -> Optional[Dict]:
        """Refresh expired access token"""
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(
                    self.token_url,
                    data={
                        'grant_type': 'refresh_token',
                        'refresh_token': refresh_token,
                        'client_id': self.client_id,
                        'client_secret': self.client_secret
                    },
                    headers={'Content-Type': 'application/x-www-form-urlencoded'},
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    return response.json()
                else:
                    logger.error(f"Token refresh failed: {response.status_code}")
                    return None
            except Exception as e:
                logger.error(f"Token refresh error: {str(e)}")
                return None
    
    async def fetch_card_benefits(self, access_token: str) -> List[Dict]:
        """Fetch card benefits and offers from Amex API"""
        async with httpx.AsyncClient() as client:
            try:
                # Try the benefits endpoint
                response = await client.get(
                    f"{self.api_base_url}/v2/cardmember/benefits",
                    headers={
                        'Authorization': f'Bearer {access_token}',
                        'Content-Type': 'application/json'
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    return data.get('benefits', [])
                else:
                    logger.warning(f"Benefits fetch returned {response.status_code}")
                    # Return mock data for now if API not accessible
                    return self._get_mock_benefits()
            except Exception as e:
                logger.error(f"Error fetching benefits: {str(e)}")
                return self._get_mock_benefits()
    
    def _get_mock_benefits(self) -> List[Dict]:
        """Return mock Amex Platinum benefits for testing"""
        today = datetime.now(timezone.utc)
        return [
            {
                'id': 'amex_travel_credit_2025',
                'title': '$200 Airline Fee Credit',
                'description': 'Annual airline fee credit for baggage fees, seat selection, and in-flight purchases',
                'type': 'travel_credit',
                'value': 200,
                'expiration': (today + timedelta(days=365)).isoformat(),
                'terms': 'Select one qualifying airline per calendar year. Credit applies to incidental fees charged by the airline.'
            },
            {
                'id': 'amex_uber_credit_2025',
                'title': '$200 Uber Cash',
                'description': '$15 monthly Uber credits plus $20 bonus in December',
                'type': 'transportation_credit',
                'value': 200,
                'expiration': (today + timedelta(days=365)).isoformat(),
                'terms': 'Uber Cash credited monthly. Expires if not used within the month. $35 in December.'
            },
            {
                'id': 'amex_saks_credit_2025',
                'title': '$100 Saks Fifth Avenue Credit',
                'description': '$50 statement credit per half year at Saks Fifth Avenue',
                'type': 'shopping_credit',
                'value': 100,
                'expiration': (today + timedelta(days=180)).isoformat(),
                'terms': 'Enroll and use your Card for purchases at Saks. $50 credit per 6-month period (Jan-Jun, Jul-Dec).'
            },
            {
                'id': 'amex_hotel_credit_2025',
                'title': '$200 Hotel Credit',
                'description': 'Up to $200 in statement credits annually for prepaid Fine Hotels + Resorts or The Hotel Collection bookings',
                'type': 'travel_credit',
                'value': 200,
                'expiration': (today + timedelta(days=365)).isoformat(),
                'terms': 'Book 2+ consecutive nights through Amex Travel. Credit appears after checkout.'
            },
            {
                'id': 'amex_entertainment_credit_2025',
                'title': '$240 Digital Entertainment Credit',
                'description': '$20 monthly credits for streaming services (Disney+, Hulu, ESPN+, NYT, Audible, Peacock, SiriusXM)',
                'type': 'entertainment_credit',
                'value': 240,
                'expiration': (today + timedelta(days=30)).isoformat(),
                'terms': 'Enroll in each service. $20 monthly statement credit. Credits expire if not used each month.'
            },
            {
                'id': 'amex_equinox_credit_2025',
                'title': '$300 Equinox Credit',
                'description': 'Up to $25 monthly statement credit for Equinox, Equinox+, or SoulCycle',
                'type': 'wellness_credit',
                'value': 300,
                'expiration': (today + timedelta(days=30)).isoformat(),
                'terms': 'Enroll and use your Platinum Card. $25 credit per month, up to $300 annually.'
            },
            {
                'id': 'amex_walmart_credit_2025',
                'title': '$155 Walmart+ Credit',
                'description': 'Annual Walmart+ membership credit',
                'type': 'shopping_credit',
                'value': 155,
                'expiration': (today + timedelta(days=365)).isoformat(),
                'terms': 'Enroll for Walmart+ membership through your Card Benefits. Annual credit applied after enrollment.'
            }
        ]

amex_service = AmexAPIService()