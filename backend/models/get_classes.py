import os
from ultralytics import YOLO

# Load the model relative to this script
MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bahanku01.pt")
model = YOLO(MODEL_PATH)

# Get the list of class names
class_list = model.names

# Print them

print(class_list)
for idx, name in sorted(class_list.items()):
    print(f"{name}")
