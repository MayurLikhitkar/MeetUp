import { Link } from "react-router-dom";
import logo from "../../assets/images/logo.png"

const Logo: React.FC = () => {
    return (
        <Link
            to="/"
            aria-label="Huddle home"
            className="inline-flex items-center gap-2 font-display font-extrabold tracking-tighter"
        >
            <img src={logo} alt="logo" className="w-8 h-8 md:w-9 md:h-9" />
            <span className="md:text-2xl text-xl">
                Huddle
            </span>
        </Link>
    );
}

export default Logo;
