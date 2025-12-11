from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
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

class CouponCreate(BaseModel):
    card_name: str
    description: str
    expiry_date: str  # ISO format
    cost: float
    category: str
    usage_limits: Optional[str] = None
    terms: Optional[str] = None

class Coupon(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_email: str
    card_name: str
    description: str
    expiry_date: str
    cost: float
    category: str
    usage_limits: Optional[str] = None
    terms: Optional[str] = None
    created_at: str

class CouponUpdate(BaseModel):
    card_name: Optional[str] = None
    description: Optional[str] = None
    expiry_date: Optional[str] = None
    cost: Optional[float] = None
    category: Optional[str] = None
    usage_limits: Optional[str] = None
    terms: Optional[str] = None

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
    # Check if user exists
    existing_user = await db.users.find_one({'email': user_data.email}, {'_id': 0})
    if existing_user:
        raise HTTPException(status_code=400, detail='Email already registered')
    
    # Create user
    user_doc = {
        'email': user_data.email,
        'password': hash_password(user_data.password),
        'name': user_data.name,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    # Generate token
    token = create_token(user_data.email)
    user = User(email=user_data.email, name=user_data.name, created_at=user_doc['created_at'])
    
    return AuthResponse(token=token, user=user)

@api_router.post("/auth/login", response_model=AuthResponse)
async def login(credentials: UserLogin):
    # Find user
    user_doc = await db.users.find_one({'email': credentials.email}, {'_id': 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail='Invalid credentials')
    
    # Verify password
    if not verify_password(credentials.password, user_doc['password']):
        raise HTTPException(status_code=401, detail='Invalid credentials')
    
    # Generate token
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
    """Send password reset email"""
    # Check if user exists
    user_doc = await db.users.find_one({'email': request.email}, {'_id': 0})
    if not user_doc:
        # Don't reveal if email exists for security
        return {'message': 'If the email exists, a reset link will be sent'}
    
    # Generate reset token
    reset_token = generate_reset_token()
    expiration = datetime.now(timezone.utc) + timedelta(hours=1)
    
    # Store token in database
    await db.password_resets.insert_one({
        'email': request.email,
        'token': reset_token,
        'expires_at': expiration.isoformat(),
        'used': False
    })
    
    # Send email
    email_service.send_password_reset_email(request.email, reset_token, user_doc['name'])
    
    return {'message': 'If the email exists, a reset link will be sent'}

@api_router.post("/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    """Reset password using token"""
    # Find reset token
    reset_doc = await db.password_resets.find_one({
        'token': request.token,
        'used': False
    }, {'_id': 0})
    
    if not reset_doc:
        raise HTTPException(status_code=400, detail='Invalid or expired reset token')
    
    # Check if token is expired
    expiration = datetime.fromisoformat(reset_doc['expires_at'])
    if datetime.now(timezone.utc) > expiration:
        raise HTTPException(status_code=400, detail='Reset token has expired')
    
    # Update password
    new_password_hash = hash_password(request.new_password)
    await db.users.update_one(
        {'email': reset_doc['email']},
        {'$set': {'password': new_password_hash}}
    )
    
    # Mark token as used
    await db.password_resets.update_one(
        {'token': request.token},
        {'$set': {'used': True}}
    )
    
    return {'message': 'Password reset successfully'}

# Coupon Routes
@api_router.post("/coupons", response_model=Coupon)
async def create_coupon(coupon_data: CouponCreate, email: str = Depends(get_current_user)):
    import uuid
    coupon_doc = {
        'id': str(uuid.uuid4()),
        'user_email': email,
        **coupon_data.model_dump(),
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
    # Check if coupon exists and belongs to user
    existing_coupon = await db.coupons.find_one({'id': coupon_id, 'user_email': email}, {'_id': 0})
    if not existing_coupon:
        raise HTTPException(status_code=404, detail='Coupon not found')
    
    # Update only provided fields
    update_data = {k: v for k, v in coupon_data.model_dump().items() if v is not None}
    if update_data:
        await db.coupons.update_one({'id': coupon_id}, {'$set': update_data})
    
    # Fetch updated coupon
    updated_coupon = await db.coupons.find_one({'id': coupon_id}, {'_id': 0})
    return Coupon(**updated_coupon)

@api_router.delete("/coupons/{coupon_id}")
async def delete_coupon(coupon_id: str, email: str = Depends(get_current_user)):
    result = await db.coupons.delete_one({'id': coupon_id, 'user_email': email})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Coupon not found')
    return {'message': 'Coupon deleted successfully'}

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

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()