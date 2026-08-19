from PIL import Image
from PIL.ExifTags import TAGS, GPSTAGS

def get_exif_data(image_path):
    """Extracts metadata from the image."""
    image = Image.open(image_path)
    exif_data = {}
    info = image._getexif()
    
    if info:
        for tag, value in info.items():
            decoded = TAGS.get(tag, tag)
            if decoded == "GPSInfo":
                gps_data = {}
                for t in value:
                    sub_decoded = GPSTAGS.get(t, t)
                    gps_data[sub_decoded] = value[t]
                exif_data[decoded] = gps_data
            else:
                exif_data[decoded] = value
    return exif_data

def convert_to_decimal(value):
    """Converts GPS degrees, minutes, and seconds to decimal format."""
    d = float(value[0])
    m = float(value[1])
    s = float(value[2])
    return d + (m / 60.0) + (s / 3600.0)

def get_lat_lon(image_path):
    """Returns the Latitude and Longitude of the photo."""
    exif_data = get_exif_data(image_path)
    
    if "GPSInfo" in exif_data:
        gps_info = exif_data["GPSInfo"]
        
        # Make sure the tags exist before converting
        if 'GPSLatitude' in gps_info and 'GPSLongitude' in gps_info:
            lat = convert_to_decimal(gps_info['GPSLatitude'])
            lat_ref = gps_info.get('GPSLatitudeRef', 'N')
            
            lon = convert_to_decimal(gps_info['GPSLongitude'])
            lon_ref = gps_info.get('GPSLongitudeRef', 'E')

            # Adjust for South and West hemispheres
            if lat_ref == "S": lat = -lat
            if lon_ref == "W": lon = -lon
            
            return lat, lon
            
    print("No GPS data found in this image.")
    return None, None

# --- Testing the code in VS Code ---
if __name__ == "__main__":
    # We will pass a test image here
    test_image = "test_photo.jpg" 
    
    try:
        lat, lon = get_lat_lon(test_image)
        if lat and lon:
            print(f"Waste Location Found! Latitude: {lat}, Longitude: {lon}")
    except FileNotFoundError:
        print(f"Error: Could not find '{test_image}'. Did you add it to your folder?")