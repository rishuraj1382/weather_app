const apiKey = '067W6JW0DTS4FHWL'; // Replace with your own API key
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const resultDiv = document.getElementById('result');

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  if (query) {
    resultDiv.innerHTML = `<p>Searching...</p>`;
    // ALWAYS search first to determine the stock's currency
    searchForSymbol(query);
  }
});

async function searchForSymbol(query) {
  const searchUrl = `https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(query)}&apikey=${apiKey}`;

  try {
    const res = await fetch(searchUrl);
    const data = await res.json();

    if (data.bestMatches && data.bestMatches.length > 0) {
      let bestMatch = data.bestMatches.find(match => match['4. region'] === 'India') || data.bestMatches[0];

      const symbol = bestMatch['1. symbol'];
      const name = bestMatch['2. name'];
      const currency = bestMatch['8. currency']; // <-- IMPORTANT: Get the currency here

      fetchStockPrice(symbol, name, currency);
    } else {
      displayError(`No results found for "${query}".`);
    }
  } catch (error) {
    displayError('An error occurred during symbol search.');
    console.error(error);
  }
}

async function fetchStockPrice(symbol, name, currency) {
  const quoteUrl = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${apiKey}`;

  try {
    const res = await fetch(quoteUrl);
    const data = await res.json();
    const stockData = data['Global Quote'];

    if (stockData && stockData['05. price']) {
      // Pass the currency to the display function
      await displayResults(stockData, name, currency);
    } else {
      displayError(`Could not fetch price data for "${name}". The API may have limits.`);
    }
  } catch (error) {
    displayError('An error occurred while fetching the stock price.');
    console.error(error);
  }
}

async function displayResults(stockData, name, currency) {
  const changePercent = stockData['10. change percent'];
  const changeValue = parseFloat(changePercent.replace('%', ''));
  const changeClass = changeValue >= 0 ? 'positive' : 'negative';
  const sign = changeValue >= 0 ? '+' : '';
  const formatInr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

  let priceHtml;

  // --- START OF THE NEW LOGIC ---
  if (currency === 'INR') {
    // If the stock is already in INR, just display it directly
    const priceInr = parseFloat(stockData['05. price']);
    priceHtml = `<p><strong>Price:</strong> ${formatInr.format(priceInr)}</p>`;

  } else {
    // Otherwise (assume USD), perform the conversion
    try {
      resultDiv.innerHTML = `<p>Fetching conversion rate...</p>`;
      const exchangeRateUrl = `https://www.alphavantage.co/query?function=CURRENCY_EXCHANGE_RATE&from_currency=USD&to_currency=INR&apikey=${apiKey}`;
      const res = await fetch(exchangeRateUrl);
      const exchangeData = await res.json();
      const exchangeRate = parseFloat(exchangeData['Realtime Currency Exchange Rate']['5. Exchange Rate']);
      
      const priceUsd = parseFloat(stockData['05. price']);
      const priceInr = priceUsd * exchangeRate;
      priceHtml = `<p><strong>Price:</strong> ${formatInr.format(priceInr)}</p>`;

    } catch (error) {
      // If conversion fails, show the original price and a warning
      console.error("Could not fetch exchange rate:", error);
      const priceOriginal = parseFloat(stockData['05. price']);
      priceHtml = `
        <p><strong>Price (${currency}):</strong> ${priceOriginal.toFixed(2)}</p>
        <p style="color: red;"><em>Could not fetch INR conversion.</em></p>
      `;
    }
  }
  // --- END OF THE NEW LOGIC ---

  resultDiv.innerHTML = `
      <p><strong>Company:</strong> ${name}</p>
      <p><strong>Symbol:</strong> ${stockData['01. symbol']}</p>
      ${priceHtml}
      <p><strong>Change:</strong> <span class="${changeClass}">${sign}${changeValue.toFixed(2)}%</span></p>
  `;
}

function displayError(message) {
  resultDiv.innerHTML = `<p style="color: red;">${message}</p>`;
}