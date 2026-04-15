import requests
import json

def test_spoonacular_recipe_api():
    # Replace with your actual API key
    api_key = " 35ea21ffc8544d34a8e71fecc4b52ba3 "
    
    # API endpoint for random recipe search
    url = "https://api.spoonacular.com/recipes/random"
    
    # Parameters for the API request
    params = {
        "number": 1,  # Just get one random recipe
        "apiKey": api_key
    }
    
    # Make the request
    print("Making API request...")
    response = requests.get(url, params=params)
    
    # Check if request was successful
    print(f"Status Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        recipe = data["recipes"][0]
        print("\nAPI is working! Here's a random recipe:")
        print(f"Title: {recipe['title']}")
        print(f"Ready in: {recipe['readyInMinutes']} minutes")
        print(f"Servings: {recipe['servings']}")
        
        if 'summary' in recipe:
            # Print just the first 150 characters of the summary
            print(f"Summary: {recipe['summary'][:150]}...")
    else:
        print("Error with the API request:")
        print(response.text)

if __name__ == "__main__":
    test_spoonacular_recipe_api()