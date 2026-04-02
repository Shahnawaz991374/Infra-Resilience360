import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ChartRow = {
  id: string;
  material: string;
  gilgitQty: number;
  muzaffargarhQty: number;
  sukkurQty: number;
};

type InventoryChartProps = {
  rows: ChartRow[];
};

export function InventoryChart({ rows }: InventoryChartProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <h2 className="text-2xl font-bold text-slate-900">Inventory Status</h2>
        <p className="text-sm text-slate-600">Bar chart comparison of hub quantities per material.</p>
      </div>

      <div className="h-[340px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="material"
              angle={-25}
              textAnchor="end"
              height={60}
              interval={0}
              tick={{ fontSize: 10, fill: "#334155" }}
            />
            <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="gilgitQty" name="Gilgit" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="muzaffargarhQty" name="Muzaffargarh" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            <Bar dataKey="sukkurQty" name="Sukkur" fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
