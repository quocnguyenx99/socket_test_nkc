import "./App.css";
import Comments from "./Comment";

function App() {
  return (
    <>
      <Comments entityType="news" entityId={123} />
    </>
  );
}

export default App;
