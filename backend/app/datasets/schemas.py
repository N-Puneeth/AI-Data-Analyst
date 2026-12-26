from pydantic import BaseModel, ConfigDict
from typing import List, Optional, Any
from datetime import datetime
from app.datasets.models import DatasetStatus, SessionStatus, MessageRole

class DatasetBase(BaseModel):
    name: str
    original_filename: str

class DatasetColumn(BaseModel):
    name: str
    type: str  # number, date or text
    unique_values: Optional[int] = None  # only known for text columns
    missing: int

class DatasetResponse(DatasetBase):
    id: int
    file_format: str
    file_size: Optional[int]
    row_count: Optional[int]
    col_count: Optional[int]
    columns: List[DatasetColumn] = []
    status: DatasetStatus
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True)

class ConversationMessageResponse(BaseModel):
    id: int
    role: MessageRole
    content: Optional[str]
    generated_code: Optional[str]
    execution_status: Optional[str]
    run: Optional[dict[str, Any]] = None
    chart_count: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class SessionCreate(BaseModel):
    title: Optional[str] = "New Analysis"
    dataset_id: Optional[int] = None

class SessionUpdate(BaseModel):
    title: str

class SessionResponse(BaseModel):
    id: int
    title: str
    status: SessionStatus
    dataset_id: Optional[int]
    created_at: datetime
    updated_at: datetime
    messages: List[ConversationMessageResponse] = []

    model_config = ConfigDict(from_attributes=True)

