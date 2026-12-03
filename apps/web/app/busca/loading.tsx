export default function CarregandoBusca() {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-6 py-10 lg:px-12 lg:py-14" aria-busy="true" aria-label="Carregando resultados">
      <div className="h-9 w-64 animate-pulse rounded bg-areia" />
      <div className="mt-8 grid gap-10 md:grid-cols-12">
        <div className="h-80 animate-pulse rounded-md bg-areia md:col-span-3" />
        <div className="space-y-5 md:col-span-9">
          {[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse border-b border-borda bg-areia/50" />)}
        </div>
      </div>
    </div>
  );
}
