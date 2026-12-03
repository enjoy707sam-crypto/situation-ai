# Return the URI to open the directions page in Google Maps for a place

## Overview

The Places API (New) allows you to retrieve direct Google Maps links for places
returned by Text Search (New), Nearby Search (New), and Place Details (New).
Specifically, you can request a `directionsUri` to allow users to open Google
Maps directly to the directions page for a place.

When using the generated `directionsUri`, the user's current location is used as
the origin, the place's location is set as the destination, and the default
travel mode is set to driving.

## Prerequisites

This capability extends core place retrieval methods. Ensure you are familiar
with making base requests using one of the following:

-   **Text Search (New)**: Return information about places based on a query
    string.
-   **Nearby Search (New)**: Return information about places near a specific
    location.
-   **Place Details (New)**: Return detailed information about a specific place.

## Implementation Workflow

### 1. Configure the Field Mask

To include the directions link in your response, you must explicitly request it
in the `X-Goog-FieldMask` HTTP header.

*   **For Text Search and Nearby Search**: Include
    `places.googleMapsLinks.directionsUri` (or `places.googleMapsLinks` to
    retrieve all available Google Maps links).
*   **For Place Details**: Include `googleMapsLinks.directionsUri` (or
    `googleMapsLinks` to retrieve all links).

### 2. Construct and Execute the Request

Include the field mask, your API key (`X-Goog-Api-Key`), and the required
attribution header (`X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1`) in your
REST call.

#### Example: Nearby Search (New) requesting only the Directions URI

```bash
curl -X POST -d '{
  "includedTypes": ["restaurant"],
  "maxResultCount": 10,
  "locationRestriction": {
    "circle": {
      "center": {
        "latitude": -33.8688,
        "longitude": 151.1957362
      },
      "radius": 500.0
    }
  }
}' \
-H 'Content-Type: application/json' \
-H 'X-Goog-Api-Key: YOUR_API_KEY' \
-H 'X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1' \
-H 'X-Goog-FieldMask: places.displayName,places.googleMapsLinks.directionsUri' \
'https://places.googleapis.com/v1/places:searchNearby'
```

#### Example: Text Search (New) requesting all Google Maps Links

If you want the directions link alongside other Google Maps links (such as the
place overview, reviews, and photos links), request the parent
`places.googleMapsLinks` object:

```bash
curl -X POST -d '{
  "textQuery" : "San Francisco International Airport"
}' \
-H 'Content-Type: application/json' \
-H 'X-Goog-Api-Key: YOUR_API_KEY' \
-H 'X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1' \
-H 'X-Goog-FieldMask: places.displayName,places.formattedAddress,places.googleMapsLinks' \
'https://places.googleapis.com/v1/places:searchText'
```

### 3. Parse the Response

Extract the `directionsUri` from the `googleMapsLinks` object inside the
returned `Place` object.

```json
{
  "places": [
    {
      "formattedAddress": "San Francisco, CA 94128, USA",
      "displayName": {
        "text": "San Francisco International Airport",
        "languageCode": "en"
      },
      "googleMapsLinks": {
        "placeUri": "https://maps.google.com/?cid=11885663895765773631",
        "directionsUri": "https://www.google.com/maps/dir//''/data=!4m7!4m6!1m1!4e2!1m2!1m1!1s0x808f778c55555555:0xa4f25c571acded3f!3e0",
        "writeAReviewUri": "https://www.google.com/maps/place//data=!4m3!3m2!1s0x808f778c55555555:0xa4f25c571acded3f!12e1",
        "reviewsUri": "https://www.google.com/maps/place//data=!4m4!3m3!1s0x808f778c55555555:0xa4f25c571acded3f!9m1!1b1",
        "photosUri": "https://www.google.com/maps/place//data=!4m3!3m2!1s0x808f778c55555555:0xa4f25c571acded3f!10e5"
      }
    }
  ]
}
```

## Important Nuances & Limitations

*   **Fixed Origin Behavior**: For Text Search (New) and Nearby Search (New),
    you can pass the `routingParameters` request parameter to specify an
    explicit origin for routing summaries and search-along-route calculations.
    However, **`routingParameters` does not affect `directionsUri`**—the
    generated Google Maps directions link will always calculate directions from
    the user's current location.
*   **Other Available Links**: If you request the entire `googleMapsLinks`
    object, you also receive:
    *   `placeUri`: Opens Google Maps to the place (equivalent to the top-level
        `googleMapsUri` field).
    *   `writeAReviewUri`: Opens a link to write a review for the place.
    *   `reviewsUri`: Opens Google Maps reviews for the place.
    *   `photosUri`: Opens photos of the place in Google Maps.
