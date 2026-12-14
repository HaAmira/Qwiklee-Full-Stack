import axios from "axios";
import SummaryApi, {baseURL} from "../common/SummaryApi.jsx";

const Axios = axios.create({
    baseURL : baseURL,
    withCredentials : true
})

//sending access token in the header
Axios.interceptors.request.use(
    async(config)=>{
        const accessToken = localStorage.getItem('accesstoken')

        if(accessToken){
            config.headers.Authorization = `Bearer ${accessToken}`
        }

        return config
    },
    (error)=>{
        return Promise.reject(error)
    }
)

// //extend the life span of access token with
// // the help refersh
Axios.interceptors.request.use(
    (response)=>{
        return response
    },

    async (error) => {
        const originalRequest = error.config;
        
        if (
          error.response?.status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          !originalRequest._skipAuthRefresh
        ) {
          originalRequest._retry = true;
        
          const refreshToken = localStorage.getItem("refreshToken");
        
          if (!refreshToken) {
            return Promise.reject(error);
          }
      
        try {
            const response = await Axios({
              ...SummaryApi.refreshToken,
              headers: {
                Authorization: `Bearer ${refreshToken}`,
              },
              _skipAuthRefresh: true,
            });
        
            const newAccessToken = response.data.data.accessToken;
        
            localStorage.setItem("accesstoken", newAccessToken);
        
            originalRequest.headers.Authorization =
              `Bearer ${newAccessToken}`;
        
            return Axios(originalRequest);
        
        } catch (refreshError) {
            localStorage.removeItem("accesstoken");
            localStorage.removeItem("refreshToken");
        
            return Promise.reject(refreshError);
        }
    }

    return Promise.reject(error);
  }
);

export default Axios;