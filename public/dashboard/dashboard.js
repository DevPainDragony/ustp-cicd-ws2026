const REPOSITORY =
  'https://github.com/DevPainDragony/ustp-cicd-ws2026';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 4
});

let features = [];

// Render text safely, including agent-generated PR titles.
function setText(id, value) {
  document.getElementById(id).textContent = value;
}

// Missing data must not be interpreted as zero.
function formatValue(value, suffix = '') {
  return value == null ? '—' : `${value}${suffix}`;
}

function formatCost(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return '—';
  }

  return currency.format(Number(value));
}

async function loadJSON(path) {
  const response = await fetch(path, {
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`Data unavailable: ${response.status}`);
  }

  return response.json();
}

function renderEfficiency(data) {
  setText('success-rate',
    formatValue(data.workflow_success_rate, '%'));

  setText('delivery-rate',
    formatValue(data.feature_delivery_rate, '%'));

  setText('run-count',
    `${data.successful_runs} of ${data.completed_runs} runs`);

  setText('merged-count', data.merged_pull_requests);

  setText('merge-time',
    formatValue(data.average_time_to_merge_hours, ' h'));

  setText('coverage',
    formatValue(data.cost_data_coverage_percent, '%'));

  setText('feature-cost',
    formatCost(data.cost_per_covered_merged_pr_usd));

  setText('unlinked-cost',
    formatCost(data.known_cost_without_linked_pr_usd));

const mergedFeatures = [
  ...data.features,
  ...(data.reviewed_features ?? [])
].filter(feature => feature.state === 'MERGED');

// Deduplicate features by pull request number.
features = [...new Map(
  mergedFeatures.map(feature => [
    feature.number,
    feature
  ])
).values()];

  renderMonthFilter();
  renderFeatures();
}

function renderCosts(data) {
  setText('total-cost',
    formatCost(data.known_total_cost_usd));

  const container =
    document.getElementById('monthly-costs');

  container.replaceChildren();

  for (const month of data.monthly) {
    const row = document.createElement('p');

    row.textContent =
      `${month.month} — ${formatCost(month.known_cost_usd)}` +
      ` (${month.complete_runs} complete reports)`;

    container.append(row);
  }
}

function renderMonthFilter() {
  const filter = document.getElementById('month-filter');

  const months = [...new Set(
    features
      .filter(feature => feature.merged_at)
      .map(feature => feature.merged_at.slice(0, 7))
  )].sort().reverse();

  filter.replaceChildren(new Option('All months', 'all'));

  for (const month of months) {
    filter.add(new Option(month, month));
  }
}

function renderFeatures() {
  const container = document.getElementById('features');
  const selected = document.getElementById('month-filter').value;

  container.replaceChildren();

  const filtered = features
    .filter(feature =>
      selected === 'all' ||
      feature.merged_at?.startsWith(selected)
    )
    .sort((a, b) =>
      (b.merged_at || '').localeCompare(a.merged_at || '')
    );

  for (const feature of filtered) {
    const article = document.createElement('article');
    article.className = 'feature';

    const date = document.createElement('p');
    date.textContent = feature.merged_at?.slice(0, 10) || 'Unknown';

    const heading = document.createElement('h3');
    const link = document.createElement('a');

    if (!Number.isSafeInteger(feature.number) ||
        feature.number <= 0) {
      continue;
    }

    link.href = `${REPOSITORY}/pull/${feature.number}`;
    link.textContent = feature.title.replace(
      '[Daily Game Dev] ', ''
    );

    heading.append(link);

    const details = document.createElement('p');
    const source = feature.source === 'human-reviewed'
        ? 'Agent-generated · Human-reviewed'
        : 'Automated agent PR';

        details.textContent =
        `PR #${feature.number} · Run ${feature.run_id} · ${source}`;

    article.append(date, heading, details);
    container.append(article);
  }

  if (!container.childElementCount) {
    container.textContent = 'No features in this period.';
  }
}

document.getElementById('month-filter')
  .addEventListener('change', renderFeatures);
let benchmarkRuns = [];

function renderBenchmarkData(data) {
  benchmarkRuns = data.runs;

  const filter =
    document.getElementById('benchmark-filter');

  filter.replaceChildren();

  benchmarkRuns.forEach((run, index) => {
    const label =
      `${run.date.slice(0, 10)} — ${run.commit.slice(0, 7)}`;

    filter.add(new Option(label, String(index)));
  });

  renderBenchmarkRun();
}

function renderBenchmarkRun() {
  const filter =
    document.getElementById('benchmark-filter');

  const container =
    document.getElementById('benchmarks');

  container.replaceChildren();

  const run = benchmarkRuns[Number(filter.value)];

  if (!run) {
    container.textContent = 'No benchmark data available.';
    return;
  }

  for (const [name, metrics] of
       Object.entries(run.benchmarks)) {

    const card = document.createElement('article');
    card.className = 'card';

    const heading = document.createElement('h2');
    heading.textContent = name;

    const speed = document.createElement('strong');

    speed.textContent =
      Math.round(metrics.operations_per_second)
        .toLocaleString('en-US') + ' ops/s';

    const mean = document.createElement('p');
    mean.textContent =
      `Mean: ${(metrics.mean_ms * 1000).toFixed(3)} µs`;

    const p99 = document.createElement('p');
    p99.textContent =
      `P99: ${(metrics.p99_ms * 1000).toFixed(3)} µs`;

    const samples = document.createElement('p');
    samples.textContent =
      `Samples: ${metrics.samples.toLocaleString('en-US')}`;

    card.append(heading, speed, mean, p99, samples);
    container.append(card);
  }
}

document.getElementById('benchmark-filter')
  .addEventListener('change', renderBenchmarkRun);
async function initialize() {
  const results = await Promise.allSettled([
    loadJSON('./data/efficiency-analysis.json')
      .then(renderEfficiency),

    loadJSON('./data/cost-analysis.json')
      .then(renderCosts),

    loadJSON('./data/benchmark-analysis.json')
      .then(renderBenchmarkData)
  ]);

  const failed = results.filter(
    result => result.status === 'rejected'
  );

  setText(
    'status',
    failed.length
      ? 'Some analytics are unavailable.'
      : 'Historical analytics snapshot loaded.'
  );
}

initialize();