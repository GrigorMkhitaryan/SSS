import React, { useState, useEffect } from 'react';
import { LogIn, Building2, Sun, Moon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, isLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const success = await login(email, password);
      if (!success) {
        setError('Invalid credentials');
      }
    } catch (err) {
      setError('Login failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-accent-50 to-accent-100 dark:from-neutral-950 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center p-4 transition-all duration-300 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary-200/30 dark:bg-primary-900/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent-200/30 dark:bg-accent-900/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
      </div>

      {/* Theme Toggle */}
      <button
        onClick={toggleTheme}
        className="fixed top-6 right-6 p-3.5 bg-white/90 dark:bg-neutral-800/90 backdrop-blur-md rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 border border-gray-200/50 dark:border-neutral-700/50 hover:scale-110 hover:rotate-12 z-50 group"
      >
        {theme === 'light' ? (
          <Moon className="w-5 h-5 text-neutral-700 dark:text-neutral-300 transition-all duration-300 group-hover:text-blue-600" />
        ) : (
          <Sun className="w-5 h-5 text-accent-500 transition-all duration-300 group-hover:text-yellow-500" />
        )}
      </button>

      <div className="bg-white/95 dark:bg-neutral-800/95 backdrop-blur-xl rounded-3xl shadow-2xl p-10 w-full max-w-md border border-gray-200/50 dark:border-neutral-700/50 transition-all duration-300 relative z-10 hover:shadow-3xl">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-primary-500 via-primary-600 to-accent-600 rounded-2xl mb-5 overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-110 hover:rotate-3 group relative">
            <div className="absolute inset-0 bg-gradient-to-tr from-white/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <img
              src="https://us4-files.zohopublic.com/public/SalesIQ/download/d_803900280_operators_796892000004505079?x-cli-msg=%7B%22x-siq-soid%22%3A%22803900280%22%2C%22x-siq-module%22%3A%22operators%22%2C%22x-siq-type%22%3A%22operator_image%22%2C%22x-siq-parentid%22%3A%22796892000004505079%22%2C%22x-siq-resourceid%22%3A%224_796892000004505079%22%2C%22x-siq-filetype%22%3A%22image%2Fjpg%22%2C%22x-siq-lsid%22%3A%22siq0c4fe161fb26fbfb3e034889434882d60623242c762847fafc5c46a3d7d2ef52%22%2C%22x-siq-cachekey%22%3A1752826792906%2C%22x-siq-nps%22%3A%22202%22%7D"
              alt="DGSpace Logo"
              className="w-full h-full object-cover relative z-10"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
                const fallback = target.nextElementSibling as HTMLElement;
                if (fallback) fallback.style.display = 'flex';
              }}
            />
            <Building2 className="w-10 h-10 text-white hidden items-center justify-center" />
          </div>
          <h1 className="text-3xl font-heading text-neutral-900 dark:text-white mb-2">DGSpace</h1>
          <p className="text-neutral-600 dark:text-neutral-400 font-text text-base">Management System</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3.5 border border-neutral-300/60 dark:border-neutral-600/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-400 transition-all duration-300 bg-white/95 dark:bg-neutral-700/95 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 hover:border-primary-300 dark:hover:border-primary-600 focus:shadow-lg focus:shadow-primary-500/10"
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Password
            </label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3.5 border border-neutral-300/60 dark:border-neutral-600/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-400 transition-all duration-300 bg-white/95 dark:bg-neutral-700/95 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 hover:border-primary-300 dark:hover:border-primary-600 focus:shadow-lg focus:shadow-primary-500/10"
              placeholder="Enter your password"
              required
            />
          </div>

          {error && (
            <div className="bg-red-50/80 dark:bg-red-900/30 backdrop-blur-sm border border-red-200/80 dark:border-red-800/80 rounded-xl p-4 text-red-700 dark:text-red-300 text-sm shadow-lg animate-slideIn">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white py-4 px-6 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center shadow-lg hover:shadow-2xl hover:shadow-primary-500/30 hover:scale-[1.02] group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            {isLoading ? (
              <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin relative z-10"></div>
            ) : (
              <>
                <LogIn className="w-5 h-5 mr-2 relative z-10 group-hover:translate-x-1 transition-transform duration-300" />
                <span className="relative z-10">Sign In</span>
              </>
            )}
          </button>
        </form>

      </div>
    </div>
  );
};

export default Login;