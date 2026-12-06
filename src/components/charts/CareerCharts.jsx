import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export function AcademicTrendChart({ semesterResults = [] }) {
  const bySemester = new Map(semesterResults.map((r) => [Number(r.semester), r]));
  const allSemesters = [1, 2, 3, 4, 5, 6, 7, 8];
  const labels = allSemesters.map((s) => `Sem ${s}`);

  // Never treat missing or pending results as 0
  const sgpaSeries = allSemesters.map((sem) => {
    const rec = bySemester.get(sem);
    if (!rec || rec.sgpa === null || rec.sgpa === undefined || rec.sgpa === '') return null;
    return Number(rec.sgpa);
  });

  let totalWeighted = 0;
  let totalCredits = 0;
  let missingCreditsEncountered = false;

  const cgpaSeries = allSemesters.map((sem) => {
    const rec = bySemester.get(sem);
    if (
      !rec ||
      (rec.completion_status || 'Completed') !== 'Completed' ||
      rec.sgpa === null ||
      rec.sgpa === undefined ||
      rec.sgpa === ''
    ) {
      return null;
    }
    const credits = Number(rec.credits_earned);
    if (!credits || credits <= 0) {
      missingCreditsEncountered = true;
      return null;
    }
    if (missingCreditsEncountered) return null;
    totalWeighted += Number(rec.sgpa) * credits;
    totalCredits += credits;
    return Number((totalWeighted / totalCredits).toFixed(2));
  });

  const data = {
    labels,
    datasets: [
      {
        label: 'Semester SGPA',
        data: sgpaSeries,
        borderColor: '#1E40AF',
        backgroundColor: 'rgba(30, 64, 175, 0.12)',
        tension: 0.3,
        fill: true,
        spanGaps: false,
        pointRadius: 5,
        pointBackgroundColor: '#1E40AF',
      },
      {
        label: 'RGPV Credit-Weighted CGPA',
        data: cgpaSeries,
        borderColor: '#D97706',
        backgroundColor: 'rgba(217, 119, 6, 0.1)',
        borderDash: [5, 5],
        tension: 0.25,
        fill: false,
        spanGaps: false,
        pointRadius: 4,
        pointBackgroundColor: '#D97706',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        min: 0,
        max: 10,
        ticks: { stepSize: 1 },
        grid: { color: '#f1f5f9' },
      },
      x: {
        grid: { display: false },
      },
    },
    plugins: {
      legend: { position: 'bottom' },
    },
  };

  return (
    <div className="h-72">
      <Line data={data} options={options} />
    </div>
  );
}

export function SemesterPerformanceBarChart({ semesterResults = [] }) {
  const bySemester = new Map(semesterResults.map((r) => [Number(r.semester), r]));
  const allSemesters = [1, 2, 3, 4, 5, 6, 7, 8];

  const data = {
    labels: allSemesters.map((s) => `Sem ${s}`),
    datasets: [
      {
        label: 'SGPA (out of 10)',
        data: allSemesters.map((sem) => {
          const r = bySemester.get(sem);
          return r && r.sgpa !== null && r.sgpa !== undefined ? Number(r.sgpa) : null;
        }),
        backgroundColor: '#0F2557',
        borderRadius: 6,
      },
      {
        label: 'Backlogs in Sem',
        data: allSemesters.map((sem) => {
          const r = bySemester.get(sem);
          return r ? Number(r.backlogs_in_sem || 0) : null;
        }),
        backgroundColor: '#EF4444',
        borderRadius: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: { min: 0, max: 10, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } },
    },
    plugins: {
      legend: { position: 'bottom' },
    },
  };

  return (
    <div className="h-72">
      <Bar data={data} options={options} />
    </div>
  );
}

export function PlacementAnalyticsChart({ records = [] }) {
  const yearMap = new Map();
  for (const row of records) {
    const yr = row.academic_year;
    if (!yearMap.has(yr)) {
      yearMap.set(yr, { placed: 0, highest: 0 });
    }
    const entry = yearMap.get(yr);
    entry.placed += Number(row.students_placed || 0);
    if (Number(row.highest_package_lpa || 0) > entry.highest) {
      entry.highest = Number(row.highest_package_lpa || 0);
    }
  }

  const years = [...yearMap.keys()].sort();
  const data = {
    labels: years,
    datasets: [
      {
        label: 'Students Placed / Offers',
        data: years.map((y) => yearMap.get(y).placed),
        backgroundColor: '#0F2557',
        borderRadius: 6,
      },
      {
        label: 'Highest Package (LPA)',
        data: years.map((y) => yearMap.get(y).highest),
        backgroundColor: '#D97706',
        borderRadius: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
    },
    scales: {
      y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div className="h-72">
      <Bar data={data} options={options} />
    </div>
  );
}

export function SkillReadinessChart({ matched = 0, missingMandatory = 0, missingPreferred = 0 }) {
  const data = {
    labels: ['Matched Skills', 'Missing Mandatory', 'Missing Preferred'],
    datasets: [
      {
        data: [matched, missingMandatory, missingPreferred],
        backgroundColor: ['#10B981', '#EF4444', '#F59E0B'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
    },
  };

  return (
    <div className="h-64">
      <Doughnut data={data} options={options} />
    </div>
  );
}

export function BranchPlacementChart({ records = [] }) {
  const branchMap = new Map();
  for (const row of records) {
    const branch = row.branch || 'All / Unspecified';
    branchMap.set(branch, (branchMap.get(branch) || 0) + Number(row.students_placed || 0));
  }

  const branches = [...branchMap.keys()];
  const data = {
    labels: branches,
    datasets: [
      {
        label: 'Students Placed',
        data: branches.map((b) => branchMap.get(b)),
        backgroundColor: '#1E40AF',
        borderRadius: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' } },
    scales: {
      y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div className="h-72">
      <Bar data={data} options={options} />
    </div>
  );
}

export function PackageTrendChart({ records = [] }) {
  const yearMap = new Map();
  for (const row of records) {
    const yr = row.academic_year;
    if (!yearMap.has(yr)) {
      yearMap.set(yr, { highest: null, avgValues: [] });
    }
    const entry = yearMap.get(yr);
    if (row.highest_package_lpa !== null && row.highest_package_lpa !== undefined) {
      const val = Number(row.highest_package_lpa);
      entry.highest = entry.highest === null ? val : Math.max(entry.highest, val);
    }
    if (row.average_package_lpa !== null && row.average_package_lpa !== undefined) {
      entry.avgValues.push(Number(row.average_package_lpa));
    }
  }

  const years = [...yearMap.keys()].sort();
  const data = {
    labels: years,
    datasets: [
      {
        label: 'Highest Package (LPA)',
        data: years.map((y) => yearMap.get(y).highest),
        borderColor: '#D97706',
        backgroundColor: 'rgba(217, 119, 6, 0.12)',
        tension: 0.3,
        spanGaps: false,
      },
      {
        label: 'Mean Average Package (LPA)',
        data: years.map((y) => {
          const vals = yearMap.get(y).avgValues;
          return vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : null;
        }),
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        tension: 0.3,
        spanGaps: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' } },
    scales: {
      y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div className="h-72">
      <Line data={data} options={options} />
    </div>
  );
}
