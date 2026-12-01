import '@styles/components/Loader.css';
export default function Loader({ inverseColors = false }) {
    return (
        <div className={`loader ${inverseColors ? 'loader-invert' : ''}`}></div>
    );
}