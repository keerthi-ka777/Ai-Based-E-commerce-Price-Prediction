let products = [];
let liveWeather = null;
let wearableProducts = [];
let currentSelectedProduct = null;
let currentSignals = null;
let currentLocation = {lat:12.9716,lon:77.5946,city:"Bengaluru",state:"Karnataka",country:"India",shopping_location:"Bengaluru, Karnataka, India"};
const $=id=>document.getElementById(id);
const money=v=>v===null||v===undefined||v===""?"Price unavailable":`₹${Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:0})}`;
const escapeHtml=s=>String(s??"").replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
async function api(url,options={}){const r=await fetch(url,options);const d=await r.json();if(!r.ok)throw new Error(d.error||d.message||"Request failed");return d;}
function weatherFactor(){
  const c=liveWeather?.current||{};
  const temp=Number(c.temperature_2m||25), rain=Number(c.precipitation||0);
  return Math.min(1,Math.max(0,(temp>=32?0.08:0)+(rain>0.2?0.12:0)));
}
function loyaltyScore(){return 5;}
function normalizeSearchText(q){return String(q||"").replace(/\bcethaphil\b/gi,"Cetaphil").replace(/\s+/g," ").trim();}
function setRange(id,outId,metricId=null){const el=$(id);if(!el)return;const out=$(outId);const update=()=>{if(out)out.textContent=el.value;if(metricId&&$(metricId))$(metricId).textContent=`${el.value}%`;};el.addEventListener("input",update);update();}
function setLiveStatus(t,ok){if($("liveStatus")){ $("liveStatus").textContent=t;$("liveStatus").classList.toggle("offline",!ok);}}
function shoppingCard(item){const title=item.title||"Product", source=item.source||"Seller", price=item.price!=null?money(item.price):(item.price_text||"Price unavailable");const old=item.old_price!=null?money(item.old_price):(item.old_price_text||"");const rating=item.rating!=null?`⭐ ${item.rating}${item.reviews?` (${Number(item.reviews).toLocaleString("en-IN")})`:""}`:"Rating unavailable";const delivery=item.delivery?`✓ ${escapeHtml(item.delivery)}`:"Delivery information not supplied";const id=String(item.id||"").replaceAll("'","\\'");return `<article class="shopping-offer-card"><div class="shopping-image"><img src="${escapeHtml(item.thumbnail||"")}" alt="${escapeHtml(title)}" onerror="this.style.display='none'"></div><div class="shopping-body"><div class="shopping-source"><b>${escapeHtml(source)}</b>${item.multiple_sources?`<span class="multi-source">Multiple sellers</span>`:""}</div><h3>${escapeHtml(title)}</h3><div class="shopping-rating">${escapeHtml(rating)}</div><div class="shopping-price">${escapeHtml(String(price))} ${old?`<span class="old-price">${escapeHtml(String(old))}</span>`:""}</div><div class="delivery">${delivery}</div>${item.snippet?`<p class="shopping-snippet">${escapeHtml(item.snippet)}</p>`:""}</div><div class="shopping-actions"><button class="buy-btn" onclick="selectLiveProduct('${id}')">Use for prediction</button><a class="buy-btn" href="${escapeHtml(item.url||"#")}" target="_blank" rel="noopener noreferrer">View at ${escapeHtml(source)} ↗</a></div></article>`;}
function populateProductSelect(){const el=$("product");if(!el)return;el.innerHTML=products.length?products.map(p=>`<option value="${escapeHtml(String(p.id))}">${escapeHtml(p.title)} • ${money(p.price)}</option>`).join(""):``;}
function setCategoryForProduct(){/* category is now inferred by the app; no user input required */}
function selectedProductById(id){return products.find(x=>String(x.id)===String(id));}
async function fillProduct(p){
  if(!p)return;
  currentSelectedProduct=p;
  const offers=products;
  try{
    // Price prediction must never depend on Reddit/social-trend availability.
    // Missing public signals are handled as neutral defaults by the model route.
    currentSignals=await api("/api/price-signals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({selected:p,offers,social_trend:null,weather_factor:weatherFactor()})});
    renderSignals(currentSignals,p);
    await loadBestValue($("search").value.trim()||p.title);
    await maybeAutoPredict();
  }catch(e){
    console.error("SmartCart price recommendation failed:",e);
    $("predictedPrice").textContent="Not available";
    $("strategy").textContent=`Prediction error: ${e.message}`;
  }
}
function renderSignals(s,p){
  const el=$("selectedOffer");
  if(el)el.innerHTML=`<div class="selected-offer-main"><img src="${escapeHtml(p.thumbnail||"")}" onerror="this.style.display='none'"><div><span>Selected live offer • ${escapeHtml(p.source||"Seller")}</span><h3>${escapeHtml(p.title||"Product")}</h3><p><b>${money(p.price)}</b>${p.rating?` • ⭐ ${p.rating}`:""}${p.reviews?` • ${Number(p.reviews).toLocaleString("en-IN")} reviews`:""}${p.delivery?` • ✓ ${escapeHtml(p.delivery)}`:""}</p></div></div>`;
  if($("predictButton"))$("predictButton").disabled=false;
}
function selectLiveProduct(id){const p=selectedProductById(id);if(!p)return;$('product').value=p.id;fillProduct(p);window.scrollTo({top:document.getElementById('dashboard').offsetTop,behavior:"smooth"});}
async function searchProducts(){const typed=$("search").value.trim();if(!typed){clearSearch();return;}const q=normalizeSearchText(typed);if(q!==typed)$('search').value=q;$('searchResults').classList.remove("hidden");$('searchResults').innerHTML=`<div class="search-loading">Searching current shopping data for <b>${escapeHtml(q)}</b>...</div>`;try{const loc=encodeURIComponent(currentLocation.shopping_location||currentLocation.city||"");const data=await api(`/api/products/search?q=${encodeURIComponent(q)}&location=${loc}`);products=data.shopping||[];populateProductSelect();setLiveStatus(data.shopping_enabled?`● Live shopping data • ${products.length} offers`:`● Live shopping not configured`,data.shopping_enabled);let html=`<div class="search-results-head"><div><h2>Current shopping results for “${escapeHtml(q)}”</h2><p>${products.length} offers • ${escapeHtml(data.shopping_location||currentLocation.shopping_location||"location not set")} • ${escapeHtml(data.shopping_source||"Live shopping provider")}</p></div><span class="search-live-dot">● ${data.shopping_enabled?"LIVE SHOPPING":"LIVE SOURCE NOT CONFIGURED"}</span></div>`;if(products.length)html+=`<div class="shopping-grid">${products.slice(0,32).map(shoppingCard).join("")}</div>`;else {const msg=data.shopping_enabled?"No matching live offers found":"Live shopping is not connected yet";const detail=data.shopping_enabled?(data.shopping_error||"The connected shopping provider returned no matching offers for this query."):(data.shopping_error||"Add SERPAPI_KEY to .env to retrieve current seller, price, image, rating and delivery data.");html+=`<div class="empty search-empty"><h3>${msg}</h3><p>${escapeHtml(detail)}</p></div>`;}html+=`<div class="search-disclaimer">Prices, seller names, ratings and delivery text are read from the connected shopping feed at search time. No DummyJSON/demo catalog is used.</div>`;$('searchResults').innerHTML=html;if(products.length){await loadBestValue(q);await fillProduct(products[0]);}else{currentSelectedProduct=null;$('predictButton').disabled=true;await loadBestValue(q);}}catch(e){$('searchResults').innerHTML=`<div class="empty">Search failed: ${escapeHtml(e.message)}</div>`;}}
$("search").addEventListener("keydown",e=>{if(e.key==="Enter")searchProducts();});
function clearSearch(){$("search").value="";$('searchResults').classList.add("hidden");products=[];populateProductSelect();currentSelectedProduct=null;currentSignals=null;$("predictButton").disabled=true;loadBestValue("");$("selectedOffer").innerHTML=`<div><span>Selected live offer</span><h3>Search a product first</h3><p>Choose any live seller offer from the search results.</p></div>`;}
async function loadSocialTrend(q){try{const d=await api(`/api/social-trend?q=${encodeURIComponent(q||"ecommerce")}`);if($("trendMetric"))$("trendMetric").textContent=d.score==null?"N/A":`${Math.round(d.score)}%`;return d;}catch(e){return {score:null};}}
async function loadWeather(){try{liveWeather=await api(`/api/weather?lat=${currentLocation.lat}&lon=${currentLocation.lon}`);const c=liveWeather.current;if(!c||c.temperature_2m==null)throw new Error("No live weather");$("weatherText").textContent=`${Number(c.temperature_2m).toFixed(1)}°C • humidity ${c.relative_humidity_2m}% • rain ${c.precipitation} mm • LIVE`;await refreshWeatherAwareAI();}catch(e){$("weatherText").textContent="Live weather unavailable.";}}
async function refreshWeatherAwareAI(){if(!liveWeather)return;const c=liveWeather.current||{};const t=Number(c.temperature_2m||0);const r=Number(c.precipitation||0);let context=t>=40?"Extreme heat":t>=35?"Very hot":r>0.2?"Rainy":Number(c.relative_humidity_2m||0)>=80?"High humidity":t>=30?"Warm":"Normal";$("strategy").textContent=`AI context: ${context}. Search results and price signals use current weather.`;if(currentSelectedProduct)await fillProduct(currentSelectedProduct);}
function formatShoppingLocation(p){
  // Keep the PIN/locality visible, but give Google Shopping a human-readable
  // locality/city/state string that it can actually resolve.
  const parts=[];
  const locality=p.name||p.suburb||p.town||p.village||p.city||"";
  if(locality)parts.push(String(locality));
  if(p.city && String(p.city).toLowerCase()!==String(locality).toLowerCase())parts.push(p.city);
  if(p.state)parts.push(p.state);
  if(p.country)parts.push(p.country);
  if(p.postcode)parts.push(String(p.postcode));
  return parts.filter(Boolean).join(", ");
}
function useMyLocation(){if(!navigator.geolocation){alert("Your browser does not support location access.");return;}$('locationSubtext').textContent="Requesting your location permission...";navigator.geolocation.getCurrentPosition(async pos=>{currentLocation.lat=pos.coords.latitude;currentLocation.lon=pos.coords.longitude;try{const d=await api(`/api/location/reverse?lat=${currentLocation.lat}&lon=${currentLocation.lon}`);const p=d.place||{};currentLocation={...currentLocation,...p,shopping_location:formatShoppingLocation(p)||[p.city,p.state,p.country].filter(Boolean).join(", ")};$('locationText').textContent=p.city||"Current location";$('locationSubtext').textContent=`${p.state||""}${p.postcode?` • PIN ${p.postcode}`:""} • used for weather and shopping results`;}catch(e){$('locationText').textContent="Current location";}await loadWeather();if($('search').value.trim())await searchProducts();},()=>{$('locationSubtext').textContent="Location permission was denied. Enter a city or PIN instead.";},{enableHighAccuracy:true,timeout:10000,maximumAge:300000});}
async function setManualLocation(){const q=$('locationCity').value.trim();if(!q)return;try{const d=await api(`/api/geocode?q=${encodeURIComponent(q)}`);const p=d.results?.[0];if(!p){alert("Location not found. Try a city, locality, or 6-digit Indian PIN code.");return;}currentLocation={lat:Number(p.latitude),lon:Number(p.longitude),city:p.city||p.name||q,state:p.state||p.admin1||"",country:p.country||"India",postcode:p.postcode||(/^[0-9]{6}$/.test(q)?q:""),shopping_location:formatShoppingLocation(p)||[p.name||q,p.state,p.country||"India"].filter(Boolean).join(", ")};$('locationText').textContent=currentLocation.city||p.name||q;$('locationSubtext').textContent=`${currentLocation.state||""}${currentLocation.postcode?` • PIN ${currentLocation.postcode}`:""} • used for weather and shopping results`;await loadWeather();if($('search').value.trim())await searchProducts();}catch(e){alert(e.message)}}

function filterOffersForQuery(items,q){
  // Google Shopping already ranks results for the entered query. Do not require
  // every typed word to occur in a seller title; that can discard valid offers.
  return items||[];
}

function scoreBestValueOffers(items){
  const priced=(items||[]).filter(p=>Number(p.price)>0);
  if(!priced.length)return {product:null,lowest_price:null,highest_rated:null,offer_count:0,price_range:{min:null,max:null}};
  const prices=priced.map(p=>Number(p.price));
  const maxPrice=Math.max(...prices)||1;
  const scored=priced.map(p=>{
    const price=Number(p.price)||0, rating=Number(p.rating)||0, reviews=Number(p.reviews)||0;
    const priceScore=Math.max(0,30*(1-Math.min(price/maxPrice,1)));
    const ratingScore=rating?(rating/5)*45:20;
    const reviewScore=reviews?Math.min(15,Math.log10(reviews+1)*4):0;
    const deliveryScore=p.delivery?10:0;
    return {...p,value_score:Number(Math.min(100,priceScore+ratingScore+reviewScore+deliveryScore).toFixed(1))};
  }).sort((a,b)=>b.value_score-a.value_score);
  return {product:scored[0]||null,lowest_price:[...priced].sort((a,b)=>Number(a.price)-Number(b.price))[0]||null,highest_rated:[...priced].sort((a,b)=>Number(b.rating||0)-Number(a.rating||0))[0]||null,offer_count:priced.length,price_range:{min:Math.min(...prices),max:Math.max(...prices)}};
}

async function loadBestValue(q=""){
  if(!q){
    $("bestValue").innerHTML=`<div><span>AI Best Value</span><h3>Search for a product</h3><p>AI will compare the current live offers by price, rating, reviews and delivery.</p></div>`;
    $("valueGrid").innerHTML="";return;
  }
  try{
    // Use the exact live offers already displayed for this search. This prevents
    // a second Google Shopping request from returning a different related item.
    let offers=filterOffersForQuery(products,q);
    // Never issue a second paid shopping search for the recommendation panel.
    // Score only the exact offers already returned to the user above.
    const d=scoreBestValueOffers(offers);
    const p=d.product;
    $("bestValue").innerHTML=p?`<div class="best-value-content"><img src="${escapeHtml(p.thumbnail||"")}" onerror="this.style.display='none'"><div><span>AI Best Value • ${p.value_score}/100</span><h3>${escapeHtml(p.title)}</h3><p><b>${money(p.price)}</b> • ${escapeHtml(p.source||"Seller")}${p.rating?` • ⭐ ${p.rating}`:""}${p.reviews?` • ${Number(p.reviews).toLocaleString("en-IN")} reviews`:""}</p><p>${p.delivery?`✓ ${escapeHtml(p.delivery)}`:"Delivery info unavailable"}</p><a class="inline-link" href="${escapeHtml(p.url||"#")}" target="_blank" rel="noopener noreferrer">View this offer ↗</a></div></div>`:`<div><span>AI Best Value</span><h3>No matching priced live offer found</h3><p>Search results are kept aligned with your exact product query.</p></div>`;
    const low=d.lowest_price,high=d.highest_rated;
    $("valueGrid").innerHTML=`<div class="value-mini"><span>Lowest live price</span><b>${low?money(low.price):"—"}</b><small>${low?escapeHtml(low.source||"Seller"):"No priced offer"}${low?.delivery?` • ✓ ${escapeHtml(low.delivery)}`:""}</small></div><div class="value-mini"><span>Highest rated</span><b>${high?.rating?`⭐ ${high.rating}`:"—"}</b><small>${high?escapeHtml(high.source||"Seller"):"No rated offer"}</small></div><div class="value-mini"><span>Live offers compared</span><b>${d.offer_count||0}</b><small>${d.price_range?.min!=null&&d.price_range?.max!=null?`${money(d.price_range.min)} – ${money(d.price_range.max)}`:"Current price range unavailable"}</small></div>`;
  }catch(e){
    $("bestValue").innerHTML=`<div><span>AI Best Value</span><h3>Live shopping data unavailable</h3><p>${escapeHtml(e.message)}</p></div>`;
    $("valueGrid").innerHTML="";
  }
}
async function maybeAutoPredict(){if(currentSelectedProduct&&currentSignals){await predictPrice(true);}}
async function predictPrice(silent=false){if(!currentSelectedProduct){if(!silent)alert("Search and select a live product first.");return;}try{if(!currentSignals){const trend=await loadSocialTrend(currentSelectedProduct.title);currentSignals=await api("/api/price-signals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({selected:currentSelectedProduct,offers:products,social_trend:trend.score,weather_factor:weatherFactor()})});renderSignals(currentSignals,currentSelectedProduct);}const s={...currentSignals,loyalty_score:loyaltyScore(),sale_event:$('saleEvent')?.value||"normal"};const body={product:currentSelectedProduct.title,category:"Auto-detected",...s,base_price:s.base_price,competitor_price:s.competitor_price,discount:s.discount,rating:s.rating,demand_score:s.demand_score,popularity_index:s.popularity_index,social_trend:s.social_trend,return_risk:s.return_risk,weather_impact:s.weather_impact};const d=await api("/api/predict-price",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});$("predictedPrice").textContent=money(d.predicted_price);$("strategy").textContent=d.strategy;$("spikeText").textContent=`${d.demand_spike.label} (${d.demand_spike.score}%). Lifecycle: ${d.lifecycle.stage}.`;$("competitorText").textContent=`${products.length} live offers compared. Selected ${currentSelectedProduct.source||"seller"}: ${money(currentSelectedProduct.price)}; market competitor benchmark: ${money(s.competitor_price)}.`;await loadBestValue($("search").value.trim());}catch(e){console.error("Random Forest prediction failed:",e);$("predictedPrice").textContent="Not available";$("strategy").textContent=`Prediction error: ${e.message}`;if(!silent)alert(e.message);}}
function setReview(t){$("review").value=t}async function analyzeReview(){try{const d=await api("/api/analyze-review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({review:$("review").value})});$("sentimentResult").textContent=`${d.sentiment} sentiment • score ${d.score}. Positive terms: ${d.positive_hits}, negative terms: ${d.negative_hits}.`;}catch(e){alert(e.message)}}
async function loadBundleOptions(){const context=$("bundleContext").value;const q=$("search").value.trim();$("bundleList").innerHTML="<p class='muted'>Loading current shopping bundle options...</p>";try{const d=await api(`/api/bundle-options?context=${encodeURIComponent(context)}&q=${encodeURIComponent(q)}&location=${encodeURIComponent(currentLocation.shopping_location||"")}`);if(!d.items?.length){$("bundleList").innerHTML=`<div class='empty'>${escapeHtml(d.message||"No live bundle products found. Configure the shopping provider.")}</div>`;return;}$("bundleList").innerHTML=d.items.slice(0,24).map((p,i)=>`<button class="bundle-item" data-index="${i}" onclick="toggleBundle(this)">${escapeHtml(p.title)}<small>${money(p.price)} • ${escapeHtml(p.source||"")}</small></button>`).join("");window.__bundleItems=d.items;}catch(e){$("bundleList").innerHTML=`<div class='empty'>${escapeHtml(e.message)}</div>`;}}
function toggleBundle(el){el.classList.toggle("selected")}
async function optimizeBundle(){const selected=[...document.querySelectorAll(".bundle-item.selected")];const items=selected.map(el=>window.__bundleItems?.[Number(el.dataset.index)]).filter(Boolean);if(items.length<2){alert("Select at least two live products.");return;}try{const d=await api("/api/bundle-optimize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items})});$("bundleResult").textContent=`${items.map(x=>x.title).join(" + ")} = ${money(d.optimized_price)} with ${d.discount_percent}% modeled bundle discount. ${d.message}`;}catch(e){alert(e.message)}}
async function getStylist(){try{const d=await api(`/api/stylist?location=${encodeURIComponent(currentLocation.shopping_location||"")}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({user_type:$("userType").value,outfit_type:$("outfitType").value,season:$("season").value,loyalty:$("stylistLoyalty").value})});const h=(d.products||[]).map(p=>`<a class="stylist-product-card" href="${escapeHtml(p.url||"#")}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(p.thumbnail||"")}" alt="" onerror="this.style.display='none'"><span><b>${escapeHtml(p.title)}</b><small>${money(p.price)} • ${escapeHtml(p.source||"Marketplace")}</small><em>View at retailer ↗</em></span></a>`).join("");$("stylistResult").innerHTML=`<h3>${escapeHtml(d.message)}</h3><p><b>Suggested materials:</b> ${d.materials.join(", ")}</p><p><b>Recommended look:</b> ${d.looks.join(" + ")}</p><p><b>Loyalty suggestion:</b> ${escapeHtml(d.loyalty_offer)}</p><h3>Current shopping matches</h3><div class="stylist-products">${h||`<p class='muted'>No matching live clothing products were returned for this selection. Try another outfit type.</p>`}</div>`;}catch(e){alert(e.message)}}
async function loadTryOnProducts(){await filterTryOn();}
async function filterTryOn(){const q=$("tryOnSearch").value.trim();$("tryOnOutfit").innerHTML="<option>Loading live wearable products...</option>";try{const d=await api(`/api/try-on-products?q=${encodeURIComponent(q)}&location=${encodeURIComponent(currentLocation.shopping_location||"")}`);wearableProducts=d.items||[];$("tryOnOutfit").innerHTML=wearableProducts.length?wearableProducts.map((p,i)=>`<option value="${i}">${escapeHtml(p.title)} • ${money(p.price)} • ${escapeHtml(p.source||"")}</option>`).join(""):"<option>No live wearable products found</option>";updateTryOnPreview();}catch(e){$("tryOnOutfit").innerHTML="<option>Live shopping search failed</option>";console.error("Google Shopping clothing lookup failed:",e);}}
function openGoogleTryOn(){
  const p=wearableProducts[Number($("tryOnOutfit").value)];
  const query=(p&&p.title)?p.title:$("tryOnSearch").value.trim()||"women dresses";
  const url="https://www.google.com/search?tbm=shop&q="+encodeURIComponent(query);
  window.open(url,"_blank","noopener,noreferrer");
}
function updateTryOnPreview(){const p=wearableProducts[Number($("tryOnOutfit").value)];$("tryOnPreview").innerHTML=p?`<img src="${escapeHtml(p.thumbnail||"")}" onerror="this.style.display='none'"><div><b>${escapeHtml(p.title)}</b><small>${escapeHtml(p.source||"")} • ${money(p.price)}</small></div>`:"";}
$("tryOnOutfit").addEventListener("change",updateTryOnPreview);

function tryOn(){openGoogleTryOn();}

async function trackSelectedProduct(){
  if(!currentSelectedProduct){alert("Search and select a product offer first.");return;}
  const low=Number($("targetMin").value),high=Number($("targetMax").value);
  if(!low||!high||low<=0||high<low){alert("Enter a valid target range, for example ₹300 to ₹400.");return;}
  try{const d=await api("/api/price-tracking",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({product:currentSelectedProduct.title,source:currentSelectedProduct.source,price:Number(currentSelectedProduct.price),url:currentSelectedProduct.url,thumbnail:currentSelectedProduct.thumbnail,target_min:low,target_max:high})});$("trackerStatus").textContent=d.in_target?"This product is already within your target range!":"Price target saved. We will check for a match.";await loadTrackedProducts();if(d.in_target)notifyPriceAlert({product:currentSelectedProduct.title,price:Number(currentSelectedProduct.price),target_min:low,target_max:high});}catch(e){alert(e.message)}
}
async function loadTrackedProducts(){try{const d=await api("/api/price-tracking");const items=d.items||[];$("trackedProducts").innerHTML=items.length?items.map(x=>`<div class="tracked-item"><div><b>${escapeHtml(x.product)}</b><small>${escapeHtml(x.source||"Marketplace")} • Target ${money(x.target_min)}–${money(x.target_max)} • Last price ${money(x.last_price)}</small><small>Last checked: ${escapeHtml(x.last_checked||"Not checked yet")}</small></div><button class="secondary" onclick="showPriceHistory(${x.id})">History</button></div>`).join(""):`<p class="muted">Your tracked products will appear here.</p>`;}catch(e){$("trackedProducts").textContent=e.message}}
async function showPriceHistory(id){try{const d=await api(`/api/price-history/${id}`);const rows=d.history||[];const panel=$("priceHistoryPanel");if(!rows.length){panel.innerHTML="<p>No price observations recorded yet.</p>";}else{const vals=rows.map(x=>Number(x.price));const min=Math.min(...vals),max=Math.max(...vals),range=max-min||1;const points=vals.map((v,i)=>`${(30+i*(540/Math.max(1,vals.length-1))).toFixed(1)},${(145-((v-min)/range)*110).toFixed(1)}`).join(" ");panel.innerHTML=`<div class="history-head"><div><b>${escapeHtml(d.product.product)}</b><small>${rows.length} recorded price checks • history begins when you started tracking</small></div><button class="secondary" onclick="document.getElementById('priceHistoryPanel').classList.add('hidden')">Close</button></div><div class="history-stats"><span>Lowest <b>${money(min)}</b></span><span>Highest <b>${money(max)}</b></span><span>Latest <b>${money(vals[vals.length-1])}</b></span></div><svg viewBox="0 0 600 175" role="img" aria-label="Recorded product price history"><line x1="25" y1="145" x2="575" y2="145" stroke="#dbe5ef"/><polyline points="${points}" fill="none" stroke="#11b8a6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${points.split(" ").map(pt=>{const [x,y]=pt.split(",");return `<circle cx="${x}" cy="${y}" r="4" fill="#2476e8"/>`}).join("")}</svg><div class="history-observations">${rows.slice(-8).reverse().map(x=>`<small>${escapeHtml(x.checked_at)} · <b>${money(x.price)}</b> · ${escapeHtml(x.source||"Marketplace")}</small>`).join("")}</div>`;}panel.classList.remove("hidden");panel.scrollIntoView({behavior:"smooth",block:"nearest"});}catch(e){alert(e.message)}}
function notifyPriceAlert(a){const message=`${a.product} is now ${money(a.price)} (your target: ${money(a.target_min)}–${money(a.target_max)}).`;$("trackerStatus").textContent=message;if("Notification" in window&&Notification.permission==="granted")new Notification("SmartCart price target reached",{body:message});else alert(message);}
async function checkTrackedPrices(){try{if("Notification" in window&&Notification.permission==="default")await Notification.requestPermission();$("trackerStatus").textContent="Checking current marketplace prices...";const d=await api("/api/price-tracking/check",{method:"POST"});$("trackerStatus").textContent=d.message+` Checked ${d.checked} tracked products.`;(d.alerts||[]).forEach(notifyPriceAlert);await loadTrackedProducts();}catch(e){$("trackerStatus").textContent=e.message}}

function scrollToSection(id){document.getElementById(id).scrollIntoView({behavior:"smooth"});}
loadWeather();loadTrackedProducts();setInterval(()=>{if(document.visibilityState==="visible")checkTrackedPrices();},60*60*1000);
