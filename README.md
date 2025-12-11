# HRMS V2 Frontend

React + TypeScript frontend for the HRMS (Human Resource Management System) application.

## Tech Stack

- **Vite** - Fast build tool and dev server
- **React 19** - UI library
- **TypeScript** - Type safety
- **React Router v7** - Client-side routing
- **TanStack Query (React Query)** - Data fetching and caching
- **Axios** - HTTP client
- **Tailwind CSS** - Utility-first CSS framework

## Project Structure

```
frontend/
├── src/
│   ├── app/                    # App-level configuration
│   │   ├── routes.tsx         # Route definitions
│   │   └── ProtectedRoute.tsx # Route protection component
│   ├── layouts/               # Layout components
│   │   ├── AuthLayout.tsx     # Authentication layout
│   │   ├── AdminLayout.tsx    # Admin dashboard layout
│   │   └── EmployeeLayout.tsx # Employee portal layout
│   ├── modules/               # Feature modules
│   │   ├── auth/             # Authentication module
│   │   │   └── LoginPage.tsx
│   │   └── employees/        # Employees module
│   │       ├── pages/
│   │       │   └── EmployeesListPage.tsx
│   │       └── routes.tsx
│   ├── shared/               # Shared utilities and components
│   │   ├── api/
│   │   │   └── client.ts     # Axios instance with interceptors
│   │   ├── components/       # Reusable UI components
│   │   │   ├── Spinner.tsx
│   │   │   ├── ErrorState.tsx
│   │   │   ├── PageShell.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── Topbar.tsx
│   │   ├── hooks/            # Custom React hooks
│   │   │   ├── useAuth.ts    # Authentication hook
│   │   │   └── usePermissions.ts # Permission checking hook
│   │   └── types/            # TypeScript type definitions
│   │       ├── auth.ts
│   │       └── employee.ts
│   ├── App.tsx               # Root component
│   └── main.tsx              # Application entry point
├── .env.development          # Environment variables (create this)
└── package.json
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Backend server running on `http://localhost:3000` (or configure `VITE_API_BASE_URL`)

### Installation

1. Navigate to the frontend directory:
   ```
   cd frontend
   ```

2. Install dependencies:
   ```
   npm install
   ```

### Environment Configuration

Create a `.env.development` file in the `frontend/` directory:

```env
VITE_API_BASE_URL=http://localhost:3000
```

If this file is missing, the app will default to `http://localhost:3000`.

### Running the Development Server

Start the development server:

```
npm run dev
```

The app will be available at `http://localhost:5173` (or the port Vite assigns).

**Note:** Run commands separately. Avoid chaining with `&&` to make debugging easier.

### Building for Production

Build the production bundle:

```
npm run build
```

The built files will be in the `dist/` directory.

### Preview Production Build

Preview the production build locally:

```
npm run preview
```

## Features

### Authentication

- Login with email and password
- JWT token-based authentication
- Automatic token storage in localStorage
- Protected routes based on authentication status
- Role-based routing (Admin vs Employee)

### Routing

The app has three main route groups:

1. **Auth Routes** (`/login`)
   - Login page

2. **Admin Routes** (`/admin/*`)
   - Dashboard
   - Employees management
   - Attendance
   - Payroll
   - Recruitment
   - Performance
   - Assets
   - Helpdesk
   - Reports
   - Settings

3. **Employee Routes** (`/employee/*`)
   - My Profile
   - My Attendance
   - My Leave
   - My Payslips
   - My Tickets

### Employees Module

- Employee list with pagination
- Search by name, email, or employee code
- Filter by department, designation, and status
- Responsive table layout
- Real-time data fetching with React Query

## API Integration

The frontend connects to the backend REST API at `/api/v1/...`. The API client is configured in `src/shared/api/client.ts` and automatically:

- Adds Authorization headers with JWT tokens
- Normalizes error responses
- Handles token refresh (to be implemented)

## Development Guidelines

### Adding New Modules

1. Create a new folder under `src/modules/[module-name]/`
2. Add pages in `pages/` subfolder
3. Define routes in `routes.tsx`
4. Import and add routes to `src/app/routes.tsx`

### Styling

- Use Tailwind CSS utility classes
- Follow the existing component patterns
- Keep components reusable and composable

### State Management

- Use React Query for server state (API data)
- Use React Context for global app state (auth)
- Use local state for component-specific state

## Troubleshooting

### API Connection Issues

- Verify the backend server is running
- Check `VITE_API_BASE_URL` in `.env.development`
- Check browser console for CORS errors

### TypeScript Errors

- Ensure all types are properly defined in `src/shared/types/`
- Check that API response types match backend models

### Build Errors

- Clear `node_modules` and reinstall: `rm -rf node_modules && npm install`
- Clear Vite cache: `rm -rf node_modules/.vite`

## Next Steps

- [ ] Implement lazy loading for route groups
- [ ] Add error boundaries
- [ ] Implement token refresh logic
- [ ] Add loading skeletons
- [ ] Enhance employee filters
- [ ] Add employee detail view
- [ ] Implement employee creation/editing forms
