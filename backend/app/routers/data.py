from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session
import os
from typing import List

from app.core.database import get_db
from app.core.security import get_current_user
from app.auth.models import User
from app.datasets.models import Dataset
from app.datasets.schemas import DatasetResponse
from app.services.uploads import save_dataset

router = APIRouter(tags=["Data and Datasets"])

@router.get("/datasets", response_model=List[DatasetResponse])
def list_datasets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all datasets uploaded by the current user."""
    datasets = db.query(Dataset).filter(Dataset.owner_id == current_user.id).order_by(Dataset.created_at.desc()).all()
    return datasets

@router.post("/data/upload")
def upload_dataset(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload a dataset, profile it, and persist to database."""
    dataset = save_dataset(db, current_user.id, file)
    return {
        "message": "Processed successfully!",
        "summary": dataset.profiling_summary,
        "dataset_id": dataset.id
    }

@router.delete("/datasets/{dataset_id}")
def delete_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a dataset and its associated file."""
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
        
    # Delete the file
    if os.path.exists(dataset.file_path):
        try:
            os.remove(dataset.file_path)
        except OSError:
            pass
            
    db.delete(dataset)
    db.commit()
    return {"message": "Dataset deleted successfully"}