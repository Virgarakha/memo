import BoardLoadingScreen from "@/components/board/BoardLoadingScreen";

export default function EmbedBoardLoading() {
  return (
    <BoardLoadingScreen
      compact
      subtitle="Loading preview..."
      phase="fetching"
    />
  );
}
