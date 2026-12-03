import Link from 'next/link';

export default function PerfilNaoEncontrado() {
  return (
    <div className="mx-auto max-w-[720px] px-6 py-16">
      <h1 className="font-display text-[32px] font-semibold">Perfil não encontrado.</h1>
      <p className="mt-3 text-grafite">Ele pode estar indisponível ou ainda não ter registro verificado.</p>
      <Link href="/busca" className="mt-5 inline-flex min-h-11 items-center font-semibold text-terracota">Voltar para a busca</Link>
    </div>
  );
}
