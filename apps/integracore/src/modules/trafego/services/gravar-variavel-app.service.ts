import { RestApiClient } from 'integra-client-sdk/rest';

// Grava uma variável do próprio app (o motor deduz o app pelo token da função).
// Exige a permissão APPLICATIONS no papel do app (default-role.ts).
export const gravarVariavelApp = async (chave: string, valor: string): Promise<void> => {
  const resposta = await new RestApiClient().post<{
    data?: { updateOneApplicationVariable?: boolean };
    errors?: Array<{ message?: string }>;
  }>('/metadata', {
    query: 'mutation Gravar($key: String!, $value: String!) { updateOneApplicationVariable(key: $key, value: $value) }',
    variables: { key: chave, value: valor },
  });

  if (resposta?.errors?.length || resposta?.data?.updateOneApplicationVariable !== true) {
    throw new Error(resposta?.errors?.map((erro) => erro.message).join('; ') || 'O motor não confirmou a gravação.');
  }
};
