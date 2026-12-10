# AI-Based E-Commerce Price Prediction — Full Stack

Flask + SQLite + Random Forest + current shopping discovery + live weather.

## Run

```powershell
py -3.13 -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python app.py
```

Open `http://127.0.0.1:5000`.

## Current shopping data

The application no longer uses DummyJSON or Open Beauty Facts as the product/price source. Search results use the configured Google Shopping provider through SerpApi. Best-value scoring uses the exact offers already loaded by search, so it does not make a second shopping request. Bundle options and stylist matches make additional searches only when those features are used. Google try-on opens externally and does not use SerpApi for image generation. The provider can return current indexed seller/source, price, old price, delivery text, rating, reviews, image and product link.

Put your server-side key in `.env`:

```text
SERPAPI_KEY=your_key_here
```

The project does not scrape Amazon/Flipkart/Myntra in the browser and does not invent their prices or delivery promises. A single shopping provider cannot guarantee every retailer in the market; official/partner retailer feeds can be added later for deeper coverage.

## Location + weather

The browser can request the user's location. The application reverse-geocodes it to a city/state and uses that context for shopping search and Open-Meteo live weather. Location is not stored in SQLite. Weather-aware recommendations change with temperature, rain and humidity. For example, 40°C+ prioritizes air conditioners, coolers, fans, sunscreen, hydration and breathable clothing.

## Features

- Live multi-seller product search
- Current price, seller, rating, reviews and delivery text when supplied by the shopping source
- Location-aware shopping
- Weather-aware recommendations
- AI Best Value Product
- Random Forest price prediction
- Modeled price recommendation from Random Forest
- Live competitor offer comparison
- Live bundle optimization across contexts
- Customer emotion/sentiment analysis
- Personal stylist with live shopping matches
- Wearable-only Virtual Try-On catalog
- Prediction history in SQLite

## Important limitation

Exact doorstep delivery dates can depend on PIN code, seller stock, account/membership and retailer-specific services. The application displays delivery information only when the connected shopping feed supplies it. Google Shopping Try-On is an external consumer feature. It is not an embedded API and does not return its generated image into SmartCart.


## SmartCart streamlined experience

- Search current shopping offers, then score the returned offers for AI Best Value and lowest/highest-rated comparisons.
- Selecting an offer triggers the Random Forest modeled price recommendation automatically. This prediction no longer waits for the optional Reddit public-trend service.
- Demand/popularity/social/return-risk proxy tiles were removed from the main dashboard because the public shopping feed does not provide reliable seller-private metrics.
- Personal Stylist displays live matching clothing cards with product images, prices, retailer names and outbound links when supplied by the shopping feed.
- Virtual Try-On uses Google's external Shopping feature only. No Gemini image generation key is required.

## Google Shopping Virtual Try-On

The Virtual Try-On section searches clothing and opens Google Shopping for the selected item. On Google, open an eligible non-sponsored top, bottom or dress listing, choose **Try it on**, and upload your photo there. SmartCart does not transfer your photo to Google and cannot import the resulting image back into its own page.

Google's official help lists India as supported. Users must be signed in, at least 18, and have Search Services History and Personalized Recommendations enabled. Not every listing is eligible; lingerie, swimwear and accessories are not supported. Google's consumer help does not publish a fixed daily try-on credit allowance. This external consumer feature is not a SerpApi or Gemini API credit.

Official guidance: https://support.google.com/googleshopping/answer/16253678

## Price tracking and alerts
The watchlist stores target ranges and price observations in SQLite. It refreshes from the configured Google Shopping/SerpApi feed and only keeps identifiable supported retailers (Amazon, Flipkart, Myntra, AJIO, Nykaa, Blinkit, Zepto and other listed retailers). Browser-side checks run hourly while the local app is open; manual checks are also available. Browser notifications require permission. This local setup cannot monitor prices while the computer/app is off; deploy with a scheduler/background worker for 24/7 alerts. Price history begins when tracking is enabled; it cannot reconstruct historical prices from before that date.

## Data honesty
Google Shopping results are aggregated observations and may link to a Google Shopping listing rather than a retailer's exact product page. Seller ratings/review counts are only shown when the feed supplies them. Seller-specific return rates and private demand metrics are not publicly exposed by this feed and are shown as unavailable rather than invented. Price prediction is a model estimate, not a guaranteed future price.

## Virtual try-on
SmartCart uses Google's external Shopping Try-On only. No Gemini image-generation API is called by the interface.
