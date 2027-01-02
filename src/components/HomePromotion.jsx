import {Link} from "react-router-dom";
import {useTestPass} from "../utils/useTestPass";
import "./Membership.css";


function TestPromotion(){
  const {pass}=useTestPass();
  if(!pass || pass.status==="paid") return null;
  return <aside className="home-promotion" aria-label="House ad">
    <small>House ad</small>
    <Link to="/learn?view=videos">Watch three short endgame lessons →</Link>
    <Link to="/membership">Try ad-free</Link>
  </aside>;
}
export function HomePromotion(){
  return import.meta.env.DEV?<TestPromotion/>:null;
}
