from extract_gps import get_lat_lon
from route_map import generate_map

def run_agent():
    print("--- Waste Management AI Agent Started ---\n")
    
    # 1. Define Driver's Current Location (Ahmedabad)
    driver_location = (23.0225, 72.5714)
    print(f"📍 Driver starting at: {driver_location}")

    # 2. Extract Waste Location from User's Photo
    photo_path = "test_photo.jpg"
    print(f"📸 Analyzing '{photo_path}' for hidden GPS data...")
    
    waste_lat, waste_lon = get_lat_lon(photo_path)

    # 3. Safety Check: Did the photo actually have GPS data?
    if waste_lat is None or waste_lon is None:
        print("❌ Error: No GPS data found. Make sure location tags were on when taking the photo.")
        return

    waste_location = (waste_lat, waste_lon)
    print(f"🎯 Waste located at: {waste_location}\n")

    # 4. Generate the Route Map
    print("🛣️ Calculating optimal route and generating map...")
    generate_map(driver_location, waste_location)
    
    print("\n--- Process Complete ---")

if __name__ == "__main__":
    run_agent()