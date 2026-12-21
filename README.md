# Market Pattern Lab

A browser-based research app that compares a population of fixed trading rules on historical daily prices and repeatedly shuffled daily returns.

## Run locally

With Node.js 20 or newer, from this directory:

    npm start

Open http://localhost:4173. No dependencies, API keys, or brokerage connections are required.

    npm test

The static app is in dist/. Serve it over HTTP; module workers do not run reliably from file:// URLs. CSVs and simulations remain in the browser. External Google Fonts are optional; system fonts are fallbacks.

## Use

Choose among the bundled Apple sample (2015-2017), Apple, Microsoft, IBM, Starbucks, or the S&P 500 price index (the latter five each cover 2007-01-03 through 2016-03-01, with 2,306 observations), or import a daily CSV with Date and Adj Close (preferred) or Close. Set the population, shuffle count, cash, costs per side, and random seed. Run the experiment. Inspect population medians, family comparisons, and individual bots. The new "How This Experiment Works" guide walks through the comparison in plain language, and the result panel explains the p-value and control assumptions. Export the complete run as JSON, including input data, rules, per-bot results, control quantiles, all control population medians, and reproducibility metadata. Export per-bot historical and control results as CSV for spreadsheet analysis.

The full 10,000-bot grid has four families: daily dip buying, daily momentum, lookback mean reversion, and lookback trend following. Each family has 2,500 distinct fixed rules. Orders execute at the following close after their signal. Cash is fixed, fractional shares are allowed, idle cash earns no interest, and terminal positions are liquidated with costs.

Primary statistic: median terminal return across the entire population. The upper-tail Monte Carlo probability includes ties and a plus-one correction. All bots share each shuffled market path. The comparison is across histories; 10,000 correlated bots are not 10,000 independent observations. A run with 99 controls and 506 prices evaluates about 500 million bot-day updates, so large imported datasets and 499 controls can take time. Cancel stops the worker.

A shuffle preserves the daily return multiset and compounded endpoint, not the original drawdown or volatility clustering. The test assumes exchangeability under its null. Evidence of ordering effects does not establish forecasting ability or future profit. Independent periods/assets and frozen rules are needed for further research; repeated experimentation can still cause data snooping.

Bundled data: [Plotly finance-charts-apple.csv](https://github.com/plotly/datasets/blob/master/finance-charts-apple.csv), 506 daily observations, 2015-02-17 through 2017-02-16, using AAPL.Adjusted. Additional AAPL, MSFT, IBM, SBUX, and GSPC series come from [Plotly stockdata.csv](https://github.com/plotly/datasets/blob/master/stockdata.csv), with 2,306 observations from 2007-01-03 through 2016-03-01. That source does not document corporate-action adjustment for its close values, so the app flags adjustment status as unverified. GSPC is a price index and excludes dividends. The [Plotly datasets repository](https://github.com/plotly/datasets) is MIT licensed. Raw-close imports do not adjust splits or dividends automatically.

Cost model: a buy's cash budget includes proportional fees/slippage; selling costs are deducted from proceeds. There are no intraday prices, spreads, taxes, cash interest, or market impact. Adjusted prices are a simplified reinvested-distribution series. One selected stock has survivorship and sample-selection limitations.


## Research and implementation choices

Phase 1 keeps the existing dependency-free JavaScript engine and its Fisher-Yates control experiment. The related [Indexing Strategy Simulator](https://github.com/RiccardoPerana/Indexing-Strategy-Simulator) is also a browser-based MIT-licensed simulator, but it studies synthetic dollar-cost averaging paths rather than this app's historical daily-return controls. It is a useful interface reference and not a drop-in statistical library. No third-party code was copied. The project remains dependency-free to keep its calculations inspectable and reproducible.

The current phase improves the beginner guide, result explanation, and data exports. Pattern detection, alternative resampling, and out-of-sample tests remain future phases so they can be implemented with separate assumptions and tests.
