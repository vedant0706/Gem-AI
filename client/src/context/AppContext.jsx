import { createContext, useContext, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { blogs_data } from "../assets/Assets.jsx";

const BASE_URL =
  import.meta.env.MODE === "production"
    ? ""
    : import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const navigate = useNavigate();

  const [isLoggedin, setIsLoggedin] = useState(false);
  const [userData, setUserData] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [blogs, setBlogs] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);

  // Create axios instance with credentials
  const axiosInstance = axios.create({
    baseURL: BASE_URL,
    withCredentials: true,
    headers: {
      "Content-Type": "application/json",
    },
  });

  axios.defaults.withCredentials = true;

  axiosInstance.interceptors.request.use(
    (config) => {
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Helper to extract user-friendly error message from API errors
  const getErrorMessage = (error) => {
    // 1. If the server sent a message in the response body, use it
    if (error.response?.data?.message) {
      return error.response.data.message;
    }

    // 2. Map common HTTP status codes to friendly messages
    if (error.response?.status) {
      const statusMessages = {
        400: "Invalid request. Please check your input and try again.",
        401: "Please log in to continue.",
        403: "You don't have permission to do this.",
        404: "The requested content was not found.",
        408: "Request timed out. Please try again.",
        409: "This action conflicts with existing data.",
        413: "The file you're uploading is too large.",
        429: "Too many requests. Please wait a moment and try again.",
        500: "Something went wrong on our end. Please try again later.",
        502: "Server is temporarily unavailable. Please try again later.",
        503: "Service is under maintenance. Please try again later.",
      };
      return statusMessages[error.response.status] || `Something went wrong (Error ${error.response.status})`;
    }

    // 3. Network / connection errors
    if (error.code === "ERR_NETWORK") {
      return "Unable to connect to the server. Please check your internet connection.";
    }
    if (error.code === "ECONNABORTED") {
      return "Request timed out. Please try again.";
    }

    // 4. Fallback
    return "Something went wrong. Please try again.";
  };

  axiosInstance.interceptors.response.use(
    (response) => {
      return response;
    },
    (error) => {
      // Attach user-friendly message so catch blocks can use error.friendlyMessage
      error.friendlyMessage = getErrorMessage(error);
      return Promise.reject(error);
    }
  );

  const fetchBlogs = async () => {
    try {
      const { data } = await axiosInstance.get("/api/blog/all");
      if (data.success && data.blogs && data.blogs.length > 0) {
        setBlogs(data.blogs);
      } else {
        setBlogs(blogs_data);
      }
    } catch (error) {
      setBlogs(blogs_data);
    }
  };

  const getAuthState = async () => {
    try {
      const { data } = await axiosInstance.get("/api/auth/is-auth", {
        withCredentials: true,
      });

      if (data.success) {
        setIsLoggedin(true);
        await getUserData();
      } else {
        setIsLoggedin(false);
      }
    } catch (error) {
      setIsLoggedin(false);
    } finally {
      setLoading(false);
    }
  };

  const getUserData = async () => {
    try {
      const { data } = await axiosInstance.get("/api/user/data", {
        withCredentials: true,
      });

      if (data.success) {
        setUserData(data.userData);
        setCurrentUserId(data.userData._id);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.friendlyMessage || error.response?.data?.message || "Failed to load user data");
    }
  };

  const handleLoginSuccess = async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));

    await getAuthState();

    toast.success("Login successful!");
    navigate("/admin");
  };

  const handleLogout = async () => {
    try {
      await axiosInstance.post("/api/auth/logout");

      setIsLoggedin(false);
      setUserData(null);
      setCurrentUserId(null);

      toast.success("Logged out successfully!");
      navigate("/login");
    } catch (error) {
      toast.error("Logout failed!");
    }
  };

  const isAdmin = userData?.role === "admin";

  const canEdit = (blog) => {
    if (!userData) return false;
    if (userData.role === "admin") return true;
    return blog.authorId?._id === userData._id;
  };

  useEffect(() => {
    getAuthState();
    fetchBlogs();
  }, []);

  const value = {
    backendUrl: BASE_URL,
    axios: axiosInstance,
    isLoggedin,
    setIsLoggedin,
    userData,
    setUserData,
    getUserData,
    currentUserId,
    blogs,
    setBlogs,
    fetchBlogs,
    input,
    setInput,
    getAuthState,
    handleLoginSuccess,
    handleLogout,
    isAdmin,
    canEdit,
    loading,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within AppProvider");
  }
  return context;
};

export default AppContext;
