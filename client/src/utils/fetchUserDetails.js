import Axios from "./Axios";
import SummaryApi from "../common/SummaryApi";
import AxiosToastError from "./AxiosToastError";

const fetchUserDetails = async()=>{
    try {
        const response = await Axios({
            ...SummaryApi.userDetails
        })
        return response.data
    }catch(error){
        console.log("error:- ",error);
        if (error.response?.status === 401) {
          // User is not logged in, or authentication failed.
          return null;
        }
    
        AxiosToastError(error);
        return null;
    }
}

export default fetchUserDetails