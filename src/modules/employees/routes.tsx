import { Route } from 'react-router-dom';
import { EmployeesListPage } from './pages/EmployeesListPage';

export const employeeRoutes = (
  <Route path="employees" element={<EmployeesListPage />} />
);

