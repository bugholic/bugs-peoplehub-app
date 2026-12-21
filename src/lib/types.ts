export type Role = 'ADMIN' | 'MANAGER' | 'EMPLOYEE';

export type PlanAccess = {
  planId: string;
  planName: string;
  status: 'ACTIVE' | 'DEACTIVATED';
  active: boolean;
  modules: string[];
  maxEmployees: number | null;
  expiresAt: string | null;
};

export type AuthSession = {
  userId: string;
  organizationId: string;
  employeeId: string;
  role: Role;
  name: string;
  accessRole: { id: string; name: string } | null;
  permissions: string[];
  plan: PlanAccess;
};

export type Ref = { id: string; name: string };
export type ManagerRef = { id: string; name: string; empCode: string };

export type Me = {
  session: AuthSession;
  employee: {
    id: string;
    empCode: string;
    firstName: string;
    lastName: string;
    email: string;
    photoUrl: string | null;
    phone?: string | null;
    joinDate?: string;
    department: Ref | null;
    designation: Ref | null;
    location?: Ref | null;
    reportingManagerId: string | null;
    /** Your own reporting manager (always visible to you). */
    reportingManager?: {
      id: string;
      name: string;
      email: string;
      photoUrl: string | null;
      designation: string | null;
    } | null;
    directReports?: number;
  } | null;
  /** The signed-in person's zone (their location's, else the org's). */
  timeZone: string;
  /** Their shift, or the organization's default; null when the org has no shifts. */
  shift: Shift | null;
  organization: { bannerUrl: string | null; timeZone: string; yearStartMonth?: number };
  /**
   * The organization's year cycle and the cycle today falls in (web docs/MOBILE-HANDOFF.md M-year-cycle):
   * leave and holiday `year` values are cycle years ("2026–27" = Apr 2026 – Mar 2027 with an April start).
   * Optional: older servers don't send it (then the calendar year applies).
   */
  yearCycle?: YearCycle;
};

export type YearCycle = { startMonth: number; year: number; label: string; from: string; to: string };

export type Shift = {
  name: string;
  startTime: string;
  endTime: string;
  minutes: number;
  endsAt: string;
};

export type PresenceStatus = 'IN' | 'OUT' | 'NOT_IN';

export type PresenceMember = {
  id: string;
  name: string;
  photoUrl: string | null;
  designation: string | null;
  status: PresenceStatus;
  /** When the current session started; only while IN. */
  since: string | null;
};

/** GET /api/attendance/department */
export type DepartmentStatus = {
  department: { id: string; name: string } | null;
  members: PresenceMember[];
};

/** GET /api/attendance/reports */
export type ReportsStatus = { members: PresenceMember[] };

/**
 * GET /api/org-chart. `team` = L1 view: you, your reporting manager and your direct
 * reports only (no skip levels); `organization` = HR/admin full chart.
 */
export type OrgChart = { scope: 'organization' | 'team'; nodes: OrgNode[] };

/** GET /api/calendar, PUT /api/calendar/preference (mirrors peoplehub/src/lib/calendar-shared.ts). */
export type CalendarStatus = 'not_asked' | 'declined' | 'needs_permission' | 'connected' | 'error';
export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string | null;
  meetingUrl: string | null;
  htmlLink: string | null;
};
export type CalendarFeed = {
  status: CalendarStatus;
  provider: 'google';
  events: CalendarEvent[];
  accountEmail: string | null;
  scope: string;
  message?: string;
};

export type EmployeeSummary = {
  id: string;
  empCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  photoUrl: string | null;
  joinDate: string;
  status: 'ACTIVE' | 'INACTIVE';
  department: Ref | null;
  designation: Ref | null;
  location: Ref | null;
  reportingManagerId: string | null;
};

export type EmployeeDetail = Omit<EmployeeSummary, 'reportingManagerId'> & {
  reportingManager: { id: string; firstName: string; lastName: string } | null;
  hasLogin: boolean;
};

export type EmployeeList = {
  items: EmployeeSummary[];
  total: number;
  page: number;
  pageSize: number;
};

export type Location = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  radiusMeters: number;
  isOffice: boolean;
};

export type Lookups = {
  departments: Ref[];
  designations: Ref[];
  locations: Location[];
  managers: ManagerRef[];
};

export type OrgNode = {
  id: string;
  name: string;
  title: string | null;
  photoUrl: string | null;
  managerId: string | null;
};

export type DayStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LEAVE'
  | 'HALF_DAY_LEAVE'
  | 'HOLIDAY'
  | 'WEEKEND'
  | 'UPCOMING';

export type WorkMode = 'OFFICE' | 'REMOTE' | 'HYBRID' | null;
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export type AttendanceSession = {
  id: string;
  checkIn: string;
  checkOut: string | null;
  workMode: 'OFFICE' | 'REMOTE';
  office: Ref | null;
};

export type AttendanceDay = {
  date: string;
  status: DayStatus;
  checkIn: string | null;
  checkOut: string | null;
  workedMinutes: number;
  regularized: boolean;
  leaveType: string | null;
  workMode: WorkMode;
  remoteStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  openSince: string | null;
  sessions: AttendanceSession[];
};

export type AttendanceMonth = {
  employeeId: string;
  month: string;
  days: AttendanceDay[];
  summary: {
    present: number;
    absent: number;
    leave: number;
    holidays: number;
    workedMinutes: number;
  };
};

export type AttendanceLog = {
  id: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  workedMinutes: number;
  workMode: WorkMode;
  openSince: string | null;
  sessions: AttendanceSession[];
  remoteRequest: { id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' } | null;
};

export type LeaveType = {
  id: string;
  name: string;
  code: string;
  annualQuota: number;
  paid: boolean;
  carryForward: boolean;
  allowHalfDay: boolean;
  active: boolean;
};

export type LeaveBalance = {
  leaveTypeId: string;
  code: string;
  name: string;
  paid: boolean;
  granted: number;
  used: number;
  pending: number;
  available: number;
};

export type LeaveBalances = { employeeId: string; year: number; balances: LeaveBalance[] };

export type LeaveRequest = {
  id: string;
  employee: { id: string; name: string; empCode: string };
  leaveType: { id: string; name: string; code: string };
  fromDate: string;
  toDate: string;
  dayPart: 'FULL' | 'FIRST_HALF' | 'SECOND_HALF';
  days: number;
  reason: string;
  status: RequestStatus;
  approver: { id: string; name: string } | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type Regularization = {
  id: string;
  employee: { id: string; name: string; empCode: string };
  date: string;
  checkIn: string;
  checkOut: string;
  reason: string;
  status: Exclude<RequestStatus, 'CANCELLED'>;
  approver: { id: string; name: string } | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type RemoteRequest = {
  id: string;
  employee: { id: string; name: string; empCode: string };
  date: string;
  checkIn: string;
  checkOut: string;
  workedMinutes: number;
  latitude: number | null;
  longitude: number | null;
  status: Exclude<RequestStatus, 'CANCELLED'>;
  approver: { id: string; name: string } | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type AttendanceReport = {
  month: string;
  items: {
    empCode: string;
    name: string;
    present: number;
    absent: number;
    leave: number;
    holidays: number;
    workedMinutes: number;
  }[];
};

export type Holiday = {
  id: string;
  date: string;
  name: string;
  locationId: string | null;
  location: Ref | null;
};
