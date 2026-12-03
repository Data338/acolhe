import { encaminharAutenticacao } from '@/lib/bff';

export async function POST(requisicao: Request): Promise<Response> {
  return encaminharAutenticacao(requisicao, 'refresh');
}
