import { useDispatch } from "react-redux";
import { setUserDetails } from "../store/useSlice";
import Axios from "./Axios";
import fetchUserDetails from "./fetchUserDetails";
import SummaryApi from "../common/SummaryApi";
import AxiosToastError from "./AxiosToastError";
import toast from "react-hot-toast";

const responseGoogle = async(authResult, dispatch, navigate) =>{

    // const dispatch = useDispatch();
        try{
            if(authResult?.code){
                console.log(authResult.code);
                const response = await Axios({
                    ...SummaryApi.continueWithGoogle,
                    data: authResult
                })
                if(response?.data.error){
                    toast.error(response.data.error);
                }

                // let { email,name,accessToken,refreshToken } = response.data.data;

                if(response?.data.success){
                    // const { email,name,accessToken,refreshToken } = response.data.data;
                    toast.success(response.data.message);
                    console.log("data:- ",response.data.data);
                    localStorage.setItem("accessToken",response.data.data.accessToken);
                    localStorage.setItem("refreshToken", response.data.data.refreshToken);

                    const userDetails=await fetchUserDetails();
                    dispatch(setUserDetails(userDetails.data))

                    navigate('/');
                }
            }
        }catch(error){
            console.log("error:- ",error);
            AxiosToastError(error);
        }
    }

    export default responseGoogle;