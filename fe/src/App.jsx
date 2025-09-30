import "./App.css";
import Comments from "./Comment";
import NotificationBell from "./NotificationBell";

function App() {
  return (
    <>
      {/* <Comments entityType="news" entityId={123} /> */}
      <div style={{ padding: 20 }}>
        <h2>Trang tin tức</h2>
        <NotificationBell userType="public" />
      </div>
    </>
  );
}

export default App;
