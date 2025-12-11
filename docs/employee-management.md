# Employee Management (Admin/HR)

## View employee list, search, and filters
- **Purpose:** Find employees by name/code and narrow by department, designation, status, etc.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees.
- **Steps:**
  1) Open Employees; use the search bar for name/email/code.
  2) Apply filters (department, designation, status, employment type, manager).
  3) Use pagination/sort as needed.
- **Result:** The table shows only employees matching the search/filters.

## Add a new employee
- **Purpose:** Create an employee record (optionally create a linked user).
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees → Add Employee.
- **Steps:**
  1) Click “Add Employee.”
  2) Enter personal info (name, email, phone), work info (code, department, designation), employment type, join date.
  3) (Optional) Toggle “Create user,” choose role, and set a password.
  4) Save.
- **Result:** Employee appears in the list with Active status; user account exists if created.

## Edit employee details
- **Purpose:** Update personal/work details for an existing employee.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees → select employee → Edit.
- **Steps:**
  1) Open the employee profile.
  2) Click “Edit” in the relevant section (personal/work).
  3) Modify fields (phone, address, department, designation, manager, employment type).
  4) Save.
- **Result:** The profile reflects updated values.

## Activate/deactivate an employee
- **Purpose:** Control employment status and access.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees → select employee.
- **Steps:**
  1) Open the employee profile.
  2) Choose the status action (Activate or Deactivate).
- **Result:** Status changes; inactive employees lose access/are excluded from active lists.

## Offboard an employee
- **Purpose:** Mark an employee as offboarded and start offboarding steps.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees → select employee → Offboard.
- **Steps:**
  1) Open the employee profile.
  2) Click “Offboard” (or equivalent action).
  3) Provide effective date/reason and confirm.
- **Result:** Employee status set to offboarded/terminated; offboarding workflow (tasks/assets/access) begins if configured.

## Upload/update employee profile photo (admin-side edit)
- **Purpose:** Set or change an employee’s profile picture.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees → select employee → Edit photo (avatar control).
- **Steps:**
  1) Click the avatar/photo control.
  2) Select an image file.
  3) Save/Upload.
  4) Refresh header/list shows the new photo.
- **Result:** `profilePhotoUrl` stored; admin list and profile header show the photo.

## Assign/update manager
- **Purpose:** Set the reporting manager for an employee.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees → select employee → Edit (work info).
- **Steps:**
  1) Open the employee profile → Edit work info.
  2) Select a manager from the dropdown.
  3) Save.
- **Result:** Manager field updated; reporting lines reflect the change.

## Bulk search + export (if available)
- **Purpose:** Export filtered employees for reporting.
- **Who can do this:** Super Admin, HR.
- **Navigation path:** Admin → Employees.
- **Steps:**
  1) Apply desired filters/search.
  2) Click “Export” (CSV/Excel).
- **Result:** A file downloads with the filtered employee data.

