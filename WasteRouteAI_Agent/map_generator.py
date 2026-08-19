import folium
import requests
import polyline
import webbrowser
import os

def generate_and_open_map(ordered_coords):
    print("🗺️ Generating interactive street map for the driver...")
    
    # OSRM expects coordinates in (Longitude, Latitude) format
    coords_str = ";".join([f"{lon},{lat}" for lat, lon in ordered_coords])
    
    # We use the standard 'route' API here, because our AI already solved the TSP order!
    url = f"http://router.project-osrm.org/route/v1/driving/{coords_str}?overview=full"
    
    response = requests.get(url)
    if response.status_code == 200:
        data = response.json()
        if data["code"] == "Ok":
            # Decode the street path
            route_geometry = data["routes"][0]["geometry"]
            route_line = polyline.decode(route_geometry)
            
            # Create a Folium map centered at the Driver's starting location
            m = folium.Map(location=ordered_coords[0], zoom_start=13)
            
            # Draw the blue route line following the streets
            folium.PolyLine(route_line, weight=5, color='blue', opacity=0.8).add_to(m)
            
            # Add markers for every stop
            for idx, coord in enumerate(ordered_coords):
                if idx == 0:
                    # The first coordinate is always the driver
                    folium.Marker(
                        location=coord, 
                        popup="Start (Driver)", 
                        icon=folium.Icon(color="green", icon="truck", prefix="fa")
                    ).add_to(m)
                else:
                    # All subsequent coordinates are waste locations
                    folium.Marker(
                        location=coord, 
                        popup=f"Waste Stop #{idx}", 
                        icon=folium.Icon(color="red", icon="trash", prefix="fa")
                    ).add_to(m)
                    
            # Save the map to an HTML file
            map_file = os.path.abspath("driver_route_map.html")
            m.save(map_file)
            
            # MAGIC TRICK: Automatically open the map in the default web browser!
            webbrowser.open(f"file://{map_file}")
            print(f"✅ Map successfully generated and opened!")
            return True
            
    print("❌ Failed to fetch street route from OSRM.")
    return False