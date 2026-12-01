import './App.css'
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.tsx';
import { ProtectedRoute, PublicOnlyRoute, AdminRoute } from './components/RouteGuards.tsx';
import LoginSignup from './pages/LoginSignup/LoginSignup.tsx';
import AdminLogin from './pages/Admin/AdminLogin.tsx';
import AdminUsers from './pages/Admin/AdminUsers.tsx';
import AdminUserTeams from './pages/Admin/AdminUserTeams.tsx';
import Dashboard from './pages/Dashboard/Dashboard';
import UserSettings from './pages/UserSettings/UserSettings.tsx';
import TeamViewer from './pages/TeamViewer/TeamViewer.tsx';
import BrowseTeams from './pages/BrowseTeams/BrowseTeams.tsx';


function App() {

  return (
    <AuthProvider>
      <BrowserRouter>
        
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/" element={<LoginSignup />} />
          </Route>
          
          {/* public: logged out visitors see Most Used and a sign in prompt */}
          <Route path="/dashboard" element={<Dashboard />} />
          
          <Route element={<ProtectedRoute />}>
            <Route path='/user-settings' element={<UserSettings />} />
            <Route path='/team-viewer/:teamId' element={<TeamViewer />} />
            <Route path='/browse-teams' element={<BrowseTeams />} />
          </Route>

          {/* no guard: an already logged in user still needs to be able to enter a work id */}
          <Route path="/admin/login" element={<AdminLogin />} />

          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminUsers />} />
            <Route path="/admin/users/:userId" element={<AdminUserTeams />} />
          </Route>
          
        </Routes>
      
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
