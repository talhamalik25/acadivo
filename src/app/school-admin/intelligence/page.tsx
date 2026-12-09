import SchoolReportCenter from "@/components/SchoolReportCenter";
import ReportsTabs from "@/components/ReportsTabs";
export default function Page() {
  return <div className="space-y-6"><ReportsTabs /><SchoolReportCenter intelligence /></div>;
}
