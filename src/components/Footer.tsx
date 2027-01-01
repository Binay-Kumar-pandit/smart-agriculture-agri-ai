
import { Sprout } from 'lucide-react'
import '../styles/Footer.css'
export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="footer-left">
        <Sprout size={15} />
        <span>
          © {new Date().getFullYear()} Agri AI
        </span>
        <i>·</i>
        <span>Smart Agriculture Platform</span>
      </div>

      <div className="footer-right">
        <span>Growing a smarter tomorrow</span>
        <span className="footer-star">✳</span>
      </div>
    </footer>
  )
}
