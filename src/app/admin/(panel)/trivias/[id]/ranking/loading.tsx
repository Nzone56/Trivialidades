export default function RankingLoading() {
  return (
    <main aria-hidden="true" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="h-11 w-40 animate-pulse rounded-md bg-muted" />
      <div className="flex flex-col gap-2">
        <div className="h-10 w-2/3 animate-pulse rounded-md bg-muted" />
        <div className="h-5 w-full animate-pulse rounded-md bg-muted" />
      </div>
      <div className="flex flex-col gap-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-16 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </main>
  );
}
