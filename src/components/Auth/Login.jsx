import React, { useState } from 'react';
import { LogIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const Login = () => {
  const { login, error: authError, loading } = useAuth();
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');

  const handleLogin = async () => {
    const { email, password } = loginForm;
    
    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }

    setError('');
    const success = await login(email, password);
    
    if (!success) {
      setError(authError || 'Invalid email or password');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleLogin();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-2xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <LogIn className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">On Cloud Payroll</h1>
          <p className="text-gray-600">Enterprise Payroll Management System</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Email
            </label>
            <input
              type="email"
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              onKeyPress={handleKeyPress}
              placeholder="Enter your email"
              disabled={loading}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Password
            </label>
            <input
              type="password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              onKeyPress={handleKeyPress}
              placeholder="Enter your password"
              disabled={loading}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              <p className="text-sm">{error}</p>
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition font-semibold text-lg shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LogIn size={20} />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-sm font-semibold text-blue-900 mb-3">Demo Credentials:</p>
          
          <div className="space-y-2 text-xs text-blue-800">
            <div>
              <p className="font-semibold">Admin:</p>
              <p>Email: <span className="font-mono bg-white px-2 py-1 rounded">admin@oncloud.com</span></p>
              <p>Password: <span className="font-mono bg-white px-2 py-1 rounded">admin123</span></p>
            </div>
            
            <div>
              <p className="font-semibold">Accountant:</p>
              <p>Email: <span className="font-mono bg-white px-2 py-1 rounded">accountant@oncloud.com</span></p>
              <p>Password: <span className="font-mono bg-white px-2 py-1 rounded">acct123</span></p>
            </div>
            
            <div>
              <p className="font-semibold">Viewer:</p>
              <p>Email: <span className="font-mono bg-white px-2 py-1 rounded">viewer@oncloud.com</span></p>
              <p>Password: <span className="font-mono bg-white px-2 py-1 rounded">view123</span></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
