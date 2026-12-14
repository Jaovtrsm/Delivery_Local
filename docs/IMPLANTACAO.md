# Operação e avaliação de implantação · 14/12/2026

**Estado atual** · execução local. Sem URL pública, contrato de hospedagem, DNS ou SMTP externo. Para a apresentação acadêmica, manter a demonstração local. Havendo orçamento e autorização, a primeira opção avaliada é uma instância paga Render com disco persistente, pela compatibilidade com a API nativa, o mesmo domínio para frontend e backend e a saída SMTP. Confirmar valores e acesso ao terminal antes de contratar.

|Opção|Persistência, HTTPS e SMTP|Custo e decisão|
|---|---|---|
|Render gratuito|Sistema de arquivos [efêmero](https://render.com/docs/free), [SMTP restrito](https://render.com/articles/can-i-send-email-over-smtp-from-render)|Inadequado para SQLite de produção.|
|Render pago|[Disco persistente com snapshots](https://render.com/docs/disks), [TLS gerenciado](https://render.com/docs/tls) e [SMTP 465/587](https://render.com/articles/can-i-send-email-over-smtp-from-render)|Referência de [preços](https://render.com/pricing) a partir de US$ 7/mês de computação e US$ 0,25 por GB/mês de disco. Verificar plano, tráfego, impostos e backup externo.|
|Railway Pro|[Volumes e backups](https://docs.railway.com/volumes/reference), [HTTPS](https://docs.railway.com/networking/public-networking) e [SMTP a partir de Pro](https://docs.railway.com/networking/outbound-networking)|[US$ 20/mês com uso incluído e excedentes](https://docs.railway.com/pricing/plans). Planos inferiores não atendem ao SMTP aprovado.|

## Procedimento proposto para Render

1. Validar Node 24, auditoria de dependências, recuperação e políticas de privacidade antes de usar dados reais. Autorizar conta, orçamento, SMTP, destinatário e tratamento dos dados separadamente.
2. Criar serviço web Node com raiz do repositório principal, revisão Git conferida e implantação automática desativada. Selecionar [NODE_VERSION](https://render.com/docs/node-version) 24.x compatível, fixando o patch testado. Anexar disco permanente **antes** da primeira execução em `/opt/render/project/src/data`. Usar uma instância. Não iniciar se não puder confirmar que o volume correto está montado. O diretório deve conter o banco e auxiliares no mesmo sistema de arquivos.
3. Comando de build `npm ci --include=dev && npm run build`. Comando de início `node api/server.mjs`. A API serve dist, rotas da SPA e /api na mesma origem. Não executar Vite como servidor público. A documentação local usa outro processo que deve permanecer desligado.
4. Configurar no painel privado `NODE_ENV=production`, `API_HOST=0.0.0.0`, `MAIL_MODE=disabled`. Definir APP_ORIGIN e APP_URL com a mesma origem HTTPS real, sem caminho nem barra final. Não definir API_PORT no provedor, pois ele oferece [PORT](https://render.com/docs/web-services). Não definir DEMO_PASSWORD. Sem a configuração explícita de host, o padrão é loopback. Em servidor próprio mantenha loopback com proxy HTTPS. Nunca definir segredos com prefixo VITE_.
5. Manter o serviço fora do tráfego público durante a preparação. Confirmar migrações em uma base própria e vazia, sem lojas ou usuários demonstrativos. Parar os escritores. No terminal privado com o volume montado e mesmo ambiente executar `node api/bootstrap.mjs` sem argumentos. Se não houver terminal interativo com acesso ao volume em manutenção, adiar a ativação. Não expor bootstrap por HTTP. O comando só cria um principal.
6. Reiniciar e conferir `GET /api/health` com status ok e database sqlite. Testar /, /admin, /recuperar-senha, cadastro, cookies Secure, isolamento e persistência após novo início. Verificar acesso com HTTPS, cabeçalhos e impossibilidade de baixar o banco. Configurar a verificação do provedor em /api/health. Uma resposta de saúde não comprova entrega de e-mail.
7. Somente após autorização, configurar SMTP conforme o README em variáveis privadas do provedor. Validar entrega com destinatário confirmado, expiração, reuso negado e leitura de avisos. Revisar limites de login atrás do proxy. Não habilitar múltiplas réplicas do arquivo SQLite.

## Backup e restauração

Agendar no ambiente autorizado uma cópia diária e antes de cada atualização. No mesmo ambiente do servidor, passar um diretório protegido já existente e separado da área pública a `node scripts/backup.mjs /caminho/protegido`. A API nativa SQLite inclui o WAL confirmado e o script valida integridade e FKs, criando uma pasta nova por execução. Exportar a cópia por canal privado para armazenamento independente, com acesso restrito e criptografia. Uma cópia no mesmo volume não basta. Não guardar no Git. Acordar retenção, responsabilidades e perda máxima aceitável.

Ensaiar restauração em volume separado sem tráfego. Parar escritores, preservar integralmente o volume anterior, verificar a cópia conforme README e iniciar uma revisão compatível. Conferir versões, contagens, pedidos, histórico e permissões. Na recuperação de uma base antiga, tratar sessões e links recuperados como potencialmente desatualizados e revogá-los antes de abrir acesso. Após mudança de esquema, não executar código antigo sobre dados novos. Em dúvida, manter o ambiente em manutenção e conservar ambos os volumes.

## Evidência local

Teste HTTP em processo de produção temporário com o build gerado pelo runner. Início, administração, entrada da loja, solicitação, detalhe de pedido, recuperação, checkout, saúde, ícone, JS e CSS responderam 200. V9 e ausência de seeds verificadas. Testes de host e porta inspecionam configuração sem expor servidor na rede. Não houve implantação no provedor, teste de HTTPS público ou SMTP real.
