export type PortalRole = "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "FINANCE" | "EXAM_STAFF" | "RECEPTIONIST" | "PARENT";
export type NavItem = { label: string; path: string; permission?: string; hideFromSidebar?: boolean; reportsEntry?: boolean; feeSetupEntry?: boolean; feeRecordsEntry?: boolean };
export type NavGroup = { label: string; items: NavItem[] };
const items = (entries: string[][]) => entries.map(([label,path,permission]) => ({label,path,permission}));
export const portalNavigation: Record<PortalRole, { title: string; root: string; scoped: string; groups: NavGroup[] }> = {
  PARENT: {title:"Parent workspace",root:"/parent",scoped:"parent",groups:[{label:"My family",items:items([["Dashboard",""],["My children","/children"],["Academics","/academics"],["Fees & payments","/fees"],["Child ID Card","/id-cards"],["Documents","/documents"],["Announcements","/notices"],["Notifications","/notifications"],["Subscription","/subscription"],["Profile","/profile"]])}]},
  SUPER_ADMIN: {title:"Platform administration",root:"/super-admin",scoped:"",groups:[{label:"Platform",items:items([["Overview",""],["Schools","/schools"],["Applications","/applications"],["Payment verification","/payments"],["Subscriptions","/subscriptions"],["Plans","/plans"],["Users","/users"],["Notice Board","/notices"],["Audit logs","/audit-logs"],["Settings","/settings"]])}]},
  SCHOOL_ADMIN: {title:"School administration",root:"/school-admin",scoped:"admin",groups:[
    {label:"Organization",items:items([["Organization overview","/organization","organization.manage"],["Branches","/organization/branches","organization.manage"],["Organization reports","/organization/reports","organization.manage"]])},
    {label:"School",items:items([["Overview",""],["Students","/students","students.view"],["Admissions","/admissions","admissions.view"],["School Document Library","/documents","students.view"],["Document templates","/settings/document-templates","settings.view"],["Staff Certificates","/staff-certificates","users.view"],["ID Card Management","/id-cards","users.manage"],["My ID Card","/my-id-card"],["Teachers","/teachers","teachers.view"],["Staff & roles","/staff","users.view"],["Parent accounts","/parents","users.manage"],["Leave requests","/teachers/leave-requests","teachers.view"]])},
    {label:"Staff attendance",items:items([["Staff attendance","/attendance/staff","staff-attendance.manage"],["Attendance settings","/attendance/settings","staff-attendance.manage"]])},
    {label:"Payroll",items:items([["Monthly payroll","/payroll","payroll.manage"],["Staff salaries","/payroll/salaries","payroll.manage"],["School calendar","/attendance/calendar","staff-attendance.manage"]])},
    {label:"Academics",items:items([["Sessions","/academics/sessions"],["Classes","/academics/classes"],["Sections","/academics/sections"],["Subjects","/academics/subjects"],["Timetable","/academics/timetable"],["Promotion","/academics/promotion","academics.promote"],["Student attendance","/attendance/students","attendance.view"]])},
    {label:"Finance",items:[
      {label:"Generate fees",path:"/finance/generate",permission:"fees.update"},
      {label:"Finance overview",path:"/finance",permission:"fees.view"},
      // Retained for existing path-based pins; the sidebar renders the single Fee setup entry below.
      {label:"Fee structures",path:"/finance/structures",permission:"fees.view",hideFromSidebar:true},
      {label:"Annual & One-Time Charges",path:"/finance/annual-charges",permission:"fees.view",hideFromSidebar:true},
      {label:"Fee setup",path:"/finance/structures",feeSetupEntry:true},
      {label:"Collect fees",path:"/finance/collection",permission:"fees.collect"},
      // Retained for existing path-based pins; the sidebar renders the single Fee records entry below.
      {label:"Fee Defaulters",path:"/finance/defaulters",permission:"fees.view",hideFromSidebar:true},
      {label:"Parent payments",path:"/finance/payment-requests",permission:"fees.view",hideFromSidebar:true},
      {label:"Challans",path:"/finance/challans",permission:"fees.view",hideFromSidebar:true},
      {label:"Receipts",path:"/finance/receipts",permission:"fees.view",hideFromSidebar:true},
      {label:"Fee records",path:"/finance/defaulters",feeRecordsEntry:true},
      {label:"Expenses",path:"/finance/expenses",permission:"fees.view"}
    ]},
    {label:"Examinations",items:items([["Exam Settings","/examinations/marksheets?settings=exam","exams.manage"],["Exam schedules","/examinations/exams","exams.view"],["Marks entry","/examinations/marks","results.enter"],["Results","/examinations/results","results.view"],["Marksheets","/examinations/marksheets","results.view"],["Certificates","/examinations/certificates","results.view"]])},
    {label:"Data Management",items:items([["Complete School Import","/data-management/complete-school-import"]])},
    {label:"Administration",items:[
      {label:"Announcements",path:"/communication/announcements"},
      {label:"Notifications",path:"/communication/notifications"},
      // Retained for existing path-based pins; the sidebar renders the single Reports entry below.
      {label:"Basic reports",path:"/reports/basic",permission:"reports.view",hideFromSidebar:true},
      {label:"Reports & Data Export",path:"/reports",permission:"reports.view",hideFromSidebar:true},
      {label:"School Intelligence & Improvement",path:"/intelligence",permission:"reports.view",hideFromSidebar:true},
      {label:"Reports",path:"/reports",permission:"reports.view",reportsEntry:true},
      {label:"Subscription & plans",path:"/subscription"},
      {label:"Payment verification",path:"/payments"},
      {label:"Settings & branding",path:"/settings",permission:"settings.view"}
    ]}]},
  TEACHER: {title:"Teacher workspace",root:"/teacher",scoped:"teacher",groups:[{label:"Teaching",items:items([["Overview",""],["My classes","/my-classes"],["Subjects","/subjects"],["Assigned students","/students"],["Timetable","/timetable"],["Student attendance","/attendance"],["Attendance reports","/attendance/reports"],["Marks entry","/marks"]])},{label:"My account",items:items([["My ID Card","/id-cards"],["My attendance","/my-attendance"],["Salary & Payroll","/salary","staff-attendance.self"],["Leave requests","/leave"],["Announcements","/announcements"],["Subscription","/subscription"],["Profile","/profile"]])}]},
  FINANCE: {title:"Finance workspace",root:"/finance",scoped:"finance",groups:[{label:"Finance",items:[
    {label:"My ID Card",path:"/id-cards"},{label:"My attendance",path:"/my-attendance",permission:"staff-attendance.self"},{label:"Salary & Payroll",path:"/salary",permission:"staff-attendance.self"},{label:"School payroll",path:"/payroll",permission:"payroll.view"},{label:"Generate fees",path:"/generate",permission:"fees.update"},{label:"Overview",path:""},
    // Retained for existing path-based pins; the sidebar renders the single Fee setup entry below.
    {label:"Fee structures",path:"/structures",hideFromSidebar:true},{label:"Annual & One-Time Charges",path:"/annual-charges",permission:"fees.view",hideFromSidebar:true},{label:"Fee setup",path:"/structures",feeSetupEntry:true},
    {label:"Collect fees",path:"/collection"},
    // Retained for existing path-based pins; the sidebar renders the single Fee records entry below.
    {label:"Fee Defaulters",path:"/defaulters",permission:"fees.view",hideFromSidebar:true},{label:"Parent payments",path:"/payment-requests",permission:"fees.view",hideFromSidebar:true},{label:"Challans",path:"/challans",hideFromSidebar:true},{label:"Receipts",path:"/receipts",hideFromSidebar:true},{label:"Fee records",path:"/defaulters",feeRecordsEntry:true},
    {label:"Document library",path:"/documents",permission:"fees.view"},{label:"Expenses",path:"/expenses"},{label:"Reports",path:"/reports"},{label:"Notice Board",path:"/notices"},{label:"Subscription",path:"/subscription"},{label:"Settings",path:"/settings"}
  ]}]},
  EXAM_STAFF: {title:"Examination workspace",root:"/exam-staff",scoped:"exam-staff",groups:[{label:"Examinations",items:items([["My ID Card","/id-cards"],["My attendance","/my-attendance","staff-attendance.self"],["Salary & Payroll","/salary","staff-attendance.self"],["Overview",""],["Exam Settings","/settings","exams.manage"],["Exam schedules","/exams"],["Candidates","/candidates"],["Marks entry","/marks"],["Results","/results"],["Marksheets","/marksheets","results.view"],["Certificates","/certificates"],["Document library","/documents","results.view"],["Reports","/reports"]])},{label:"My account",items:items([["Notice Board","/notices"],["Notifications","/notifications"],["Subscription","/subscription"],["Profile","/profile"]])}]},
  RECEPTIONIST: {title:"Front desk workspace",root:"/receptionist",scoped:"staff",groups:[{label:"Front desk",items:items([["My ID Card","/id-cards"],["My attendance","/my-attendance","staff-attendance.self"],["Salary & Payroll","/salary","staff-attendance.self"],["Overview",""],["Admissions","/admissions"],["Document library","/documents","students.view"],["Student directory","/students"],["Parents","/parents"],["Visitors","/visitors"],["Appointments","/appointments"],["Requests","/requests"]])},{label:"My account",items:items([["Notice Board","/notices"],["Notifications","/notifications"],["Subscription","/subscription"],["Profile","/profile"]])}]},
};
