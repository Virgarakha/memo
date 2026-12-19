import BoardLoadingScreen from "@/components/board/BoardLoadingScreen";

export default function NewBoardRouteLoading() {
  return (
    <BoardLoadingScreen subtitle="Creating new board..." phase="fetching" />
  );
}
