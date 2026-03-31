from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List
from datetime import datetime
from enum import Enum

# Enums
class UserRole(str, Enum):
    MEMBER = "MEMBER"
    GROUP_ADMIN = "GROUP_ADMIN"
    CENTRAL_ADMIN = "CENTRAL_ADMIN"

class ExpenseStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"

class ExpenseCategory(str, Enum):
    GROCERIES = "GROCERIES"
    UTILITIES = "UTILITIES"
    RENT = "RENT"
    INTERNET = "INTERNET"
    CLEANING = "CLEANING"
    MAINTENANCE = "MAINTENANCE"
    ENTERTAINMENT = "ENTERTAINMENT"
    OTHER = "OTHER"

class NotificationType(str, Enum):
    EXPENSE_SUBMITTED = "EXPENSE_SUBMITTED"
    EXPENSE_APPROVED = "EXPENSE_APPROVED"
    EXPENSE_REJECTED = "EXPENSE_REJECTED"
    BUDGET_WARNING = "BUDGET_WARNING"
    MEMBER_JOINED = "MEMBER_JOINED"
    MEMBER_REMOVED = "MEMBER_REMOVED"
    BUDGET_UPDATED = "BUDGET_UPDATED"

# User Models
class UserBase(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(UserBase):
    id: str
    role: UserRole = UserRole.MEMBER
    profile_image: Optional[str] = None
    email_verified: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_active_at: datetime = Field(default_factory=datetime.utcnow)

class UserInDB(User):
    password_hash: str

# Group Models
class GroupBase(BaseModel):
    name: str
    description: Optional[str] = None
    monthly_budget: float
    currency: str = "USD"

class GroupCreate(GroupBase):
    pass

class GroupUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    monthly_budget: Optional[float] = None
    currency: Optional[str] = None
    is_active: Optional[bool] = None

class Group(GroupBase):
    id: str
    admin_id: str
    current_balance: float
    start_date: datetime = Field(default_factory=datetime.utcnow)
    end_date: Optional[datetime] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# Expense Models
class ExpenseBase(BaseModel):
    amount: float
    description: str
    category: ExpenseCategory
    date: datetime = Field(default_factory=datetime.utcnow)

class ExpenseCreate(ExpenseBase):
    group_id: str
    receipt_image: Optional[str] = None

class ExpenseUpdate(BaseModel):
    amount: Optional[float] = None
    description: Optional[str] = None
    category: Optional[ExpenseCategory] = None
    date: Optional[datetime] = None

class ExpenseReview(BaseModel):
    status: ExpenseStatus
    rejection_reason: Optional[str] = None

class Expense(ExpenseBase):
    id: str
    group_id: str
    user_id: str
    status: ExpenseStatus = ExpenseStatus.PENDING
    receipt_image: Optional[str] = None
    submitted_at: datetime = Field(default_factory=datetime.utcnow)
    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[str] = None
    rejection_reason: Optional[str] = None

# Group Member Models
class GroupMemberBase(BaseModel):
    user_id: str
    group_id: str

class GroupMemberCreate(GroupMemberBase):
    pass

class GroupMember(GroupMemberBase):
    id: str
    role: UserRole = UserRole.MEMBER
    joined_at: datetime = Field(default_factory=datetime.utcnow)
    is_active: bool = True
    total_expenses: float = 0.0

# Notification Models
class NotificationBase(BaseModel):
    title: str
    message: str
    type: NotificationType

class NotificationCreate(NotificationBase):
    user_id: str
    group_id: Optional[str] = None
    data: Optional[dict] = None

class Notification(NotificationBase):
    id: str
    user_id: str
    group_id: Optional[str] = None
    data: Optional[dict] = None
    is_read: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Response Models
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User

class GroupWithMembers(Group):
    members: List[User] = []
    member_count: int = 0

class ExpenseWithUser(Expense):
    user_name: str
    user_email: str

class DashboardStats(BaseModel):
    total_groups: int
    total_expenses: float
    pending_approvals: int
    active_groups: int

class GroupStats(BaseModel):
    total_spent: float
    remaining_budget: float
    total_expenses: int
    pending_expenses: int
    approved_expenses: int
    category_breakdown: dict
    member_spending: List[dict]
    daily_spending: List[dict]

# Work/Chore Models
class WorkType(str, Enum):
    UTENSILS_CLEANING = "UTENSILS_CLEANING"
    FLOOR_CLEANING = "FLOOR_CLEANING"
    CUSTOM = "CUSTOM"

class WorkBase(BaseModel):
    name: str
    work_type: WorkType
    description: Optional[str] = None

class WorkCreate(WorkBase):
    group_id: str

class Work(WorkBase):
    id: str
    group_id: str
    created_by: str
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class WorkAssignmentBase(BaseModel):
    work_id: str
    user_id: str
    assigned_date: datetime

class WorkAssignmentCreate(WorkAssignmentBase):
    pass

class WorkAssignment(WorkAssignmentBase):
    id: str
    group_id: str
    status: str = "PENDING"  # PENDING, COMPLETED, SKIPPED
    completed_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class WorkAssignmentWithDetails(WorkAssignment):
    work_name: str
    work_type: str
    user_name: str

# Group Invitation Model
class GroupInvitation(BaseModel):
    email: str
