import folium
import requests
import polyline

def get_route(driver_coords, waste_coords):
    """Fetches the shortest driving route using the OSRM API."""
    # OSRM expects coordinates in Longitude, Latitude format
    coords = f"{driver_coords[1]},{driver_coords[0]};{waste_coords[1]},{waste_coords[0]}"
    url = f"http://router.project-osrm.org/route/v1/driving/{coords}?overview=full"
    
    response = requests.get(url)
    if response.status_code == 200:
        data = response.json()
        if data["code"] == "Ok":
            # Extract distance (convert to km) and the route geometry
            distance_km = data["routes"][0]["distance"] / 1000
            route_geometry = data["routes"][0]["geometry"]
            return distance_km, route_geometry
    print("Error fetching route.")
    return None, None

def generate_map(driver_coords, waste_coords):
    print("Calculating the shortest road distance...")
    distance, route_geometry = get_route(driver_coords, waste_coords)
    
    if not route_geometry:
        return

    print(f"Shortest route found: {distance:.2f} km")
    
    # Decode the geometry string into a list of (Lat, Lon) points for the map
    route_coords = polyline.decode(route_geometry)

    print("Generating interactive map...")
    # Create the base map centered between the two points
    center_lat = (driver_coords[0] + waste_coords[0]) / 2
    center_lon = (driver_coords[1] + waste_coords[1]) / 2
    m = folium.Map(location=[center_lat, center_lon], zoom_start=8)

    # Draw the route line
    folium.PolyLine(
        route_coords,
        weight=5,
        color='blue',
        opacity=0.8
    ).add_to(m)

    # Add marker for the Driver (Ahmedabad)
    folium.Marker(
        location=driver_coords,
        popup='Driver Location',
        icon=folium.Icon(color='green', icon='truck', prefix='fa')
    ).add_to(m)

    # Add marker for the Waste (Extracted from photo)
    folium.Marker(
        location=waste_coords,
        popup='Waste Location',
        icon=folium.Icon(color='red', icon='trash', prefix='fa')
    ).add_to(m)

    # Save to file
    html_file = "shortest_route.html"
    m.save(html_file)
    print(f"Success! Map saved as {html_file}")

if __name__ == "__main__":
    # Your current location (Ahmedabad)
    driver = (23.0225, 72.5714)
    
    # The location extracted from your test_photo.jpg
    waste = (22.5003773, 71.2437244)
    
    generate_map(driver, waste)