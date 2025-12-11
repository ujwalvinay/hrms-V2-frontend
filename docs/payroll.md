# Payroll & Payslips (Admin/HR)

## Configure payroll components (allowances, deductions)
- **Purpose:** Manage earning/deduction components used in payroll.
- **Who can do this:** Super Admin, Payroll Admin/HR with payroll permissions.
- **Navigation path:** Admin → Payroll → Settings (Allowance Types / Deduction Types).
- **Steps:**
  1) Open the relevant tab (Allowance Types or Deduction Types).
  2) Click Add to create, or Edit to update an existing component.
  3) Set name, code, type/category, and any calculation settings.
  4) Save.
- **Result:** Components are available for payroll runs, allowance requests, and deductions.

## Process a payroll run
- **Purpose:** Generate payslips for a payroll period.
- **Who can do this:** Super Admin, Payroll Admin/HR with payroll permissions.
- **Navigation path:** Admin → Payroll → Runs.
- **Steps:**
  1) Select a draft/processed run and click Process (or Reprocess if enabled).
  2) Wait for processing to complete; review totals and payslips.
- **Result:** Payslips are generated in draft/processed state for review.

## Lock and approve a payroll run
- **Purpose:** Finalize payslips and make them available to employees.
- **Who can do this:** Super Admin, Payroll Admin/HR with approval permissions.
- **Navigation path:** Admin → Payroll → Runs → open run.
- **Steps:**
  1) After processing, click Lock to freeze the run.
  2) Click Approve to move payslips to Approved.
  3) (Optional) Unlock if rollback is allowed, then reprocess and re-approve.
- **Result:** Payslips transition to Approved; employees can view approved/paid payslips.

## View/export payslips
- **Purpose:** Inspect and export payslip data.
- **Who can do this:** Super Admin, Payroll Admin/HR with payroll permissions.
- **Navigation path:** Admin → Payroll → Payslips (or via a Run detail).
- **Steps:**
  1) Filter by period/status/employee.
  2) Open a payslip to view breakdown (earnings, deductions, overtime, allowances).
  3) Use Export/Download if available.
- **Result:** Payslip details are accessible; exports/downloads are generated.

## Manage allowance requests (admin side)
- **Purpose:** Approve or reject employee-submitted allowance requests.
- **Who can do this:** Super Admin, Payroll Admin/HR with payroll permissions.
- **Navigation path:** Admin → Payroll → Allowance Requests.
- **Steps:**
  1) Filter to Pending.
  2) Review each request (component, period, amount, attachment/reason).
  3) Approve or Reject; add notes if required.
- **Result:** Request status updates; approved requests flow into payroll calculation.

## Manage employee deductions
- **Purpose:** Add or edit employee-specific deductions.
- **Who can do this:** Super Admin, Payroll Admin/HR with payroll permissions.
- **Navigation path:** Admin → Payroll → Employee Deductions (or via Employee Profile → Payroll tab).
- **Steps:**
  1) Select the employee.
  2) Add/Edit a deduction: choose deduction component, amount, start/end period, reason.
  3) Save.
- **Result:** Deductions are stored and applied in payroll runs for the relevant periods.

