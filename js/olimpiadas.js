/* Olimpíadas Empresariais. Cada modalidade tem a sua página, e o torneio dela usa as mesmas telas dos anuais.
   As modalidades ficam em OLIMPIADAS, em js/regras.js. */
(function (g) {
  'use strict';
  const R = g.Regras, DB = g.DB, T = g.T, { h, cru, ARTE, campo, vazio, selo } = T;
  const base = c => R.MODALIDADES[c.modalidade].base || c.modalidade;
  const doEvento = k => DB.doEvento('olimpiadas').filter(c => base(c) === k), sit = c => DB.situacao(c, 0);
  const desenho = (a, m) => cru(`<svg class="${a}" viewBox="0 0 320 200" ${a ? '' : 'preserveAspectRatio="xMidYMid slice"'} aria-hidden="true">${ARTE[m.arte]}</svg>`);

  function cartao(k) {
    const m = R.MODALIDADES[k], l = doEvento(k), s = ['aberta', 'jogo', 'fechada', 'fim'].find(x => l.some(c => sit(c) === x));
    const i = R.OLIMPIADAS.indexOf(k);
    return h`<a class="modalidade" href="#/modalidade/${k}"><span class="peca c${i % 5} f${i % 4}">${T.esporte(k)}</span><span class="mod-nome"><strong>${m.nome}</strong>${s ? selo(s) : T.eu().admin ? h`<span class="iniciar">Iniciar torneio</span>` : h`<span class="logo-mais">Em breve</span>`}</span></a>`;
  }
  const tela = () => h`<div class="capa-oli"><div class="capa-marca"><h1>${T.logoOli()}</h1><p>${R.OLIMPIADAS.length} modalidades, com quadro de medalhas e de pontos.</p></div>${T.mosaico()}</div>
    ${T.eu().admin ? g.Admin.oQueFazer() : T.meus()}
    ${resumo()}
    <section><h2>Modalidades</h2><div class="modalidades">${R.OLIMPIADAS.map(cartao)}</div></section>
    ${T.eu().admin ? h`<section><h2>Relatório de atestados</h2><p class="nota">Todos os inscritos nas Olimpíadas, com as modalidades de cada um: quem entregou, quem falta e a situação.</p><div class="acoes"><button class="b claro" data-ac="baixar" data-r="atestados" data-de="olimpiadas">PDF</button><button class="b claro" data-ac="baixar" data-r="atestados-x" data-de="olimpiadas">Excel</button></div></section>` : ''}`;

  function telaModalidade(k) {
    const m = R.MODALIDADES[k], l = doEvento(k), adm = T.eu().admin;
    return h`<div class="faixa" style="--piso:${m.piso}">${desenho('arte', m)}${T.voltar('#/')}<span class="camp-mod">Olimpíadas Empresariais</span><h1>${m.nome}</h1></div>
      ${l.length ? h`<section><h2>Torneios</h2><div class="camps">${l.map(T.cartaoCamp)}</div></section>` : adm ? '' : vazio('O torneio desta modalidade ainda não começou. Quando as inscrições abrirem, aparece aqui.')}
      ${!adm ? '' : l.length ? h`<details class="bloco"><summary>Iniciar outro torneio de ${m.nome}</summary>${formulario(k, m)}</details>` : h`<section class="bloco"><h2>Iniciar torneio</h2><p>As inscrições abrem na hora. O formato (grupos, chave ou ordem de chegada) você escolhe depois, quando encerrar as inscrições.</p>${formulario(k, m)}</section>`}`;
  }
  /* ---------- quadro de medalhas e de pontos ----------
     Só entram torneios terminados. Cada inscrição do país conta: Brasil 1 e Brasil 2 somam para o Brasil. */
  function contas(k, ano, lista) {
    const P = {}, provas = [];
    (lista || DB.doEvento('olimpiadas')).forEach(c => {
      const e = c.etapas[0], b = base(c); if ((k && b !== k) || (ano && e.data.slice(0, 4) !== ano)) return;
      const m = R.montar(e); if (!m || !m.completo) return;
      const l = m.ordem.map(id => { const t = DB.equipe(e, id), pais = t.pais || t.nome; return { pais, nome: DB.nomeEquipe(c, t), l: m.lugar[id], p: R.pontosDoLugar(m.lugar[id], c.ranking, c.resto) }; });
      l.forEach(x => { const q = P[x.pais] = P[x.pais] || { pais: x.pais, med: [0, 0, 0], p: 0, por: {} }; if (x.l < 4) q.med[x.l - 1]++; q.p += x.p; q.por[b] = (q.por[b] || 0) + x.p; });
      provas.push({ c, b, l });
    });
    const posto = (l, v) => { l.sort((a, b) => v(b).reduce((r, n, i) => r || n - v(a)[i], 0) || a.pais.localeCompare(b.pais)); let pos = 0; return l.map((x, i) => { if (!i || v(x).join() !== v(l[i - 1]).join()) pos = i + 1; return { ...x, pos }; }); };
    const todos = Object.values(P);
    return { provas, medalhas: posto(todos.filter(x => x.med.some(n => n)), x => x.med), pontos: posto(todos.slice(), x => [x.p]) };
  }
  /* resultados inventados, só na memória desta aba, para ver como o quadro fica */
  let ensaio = null;
  const PAISES = ['Brasil', 'Suécia', 'Itália', 'Japão', 'França', 'Chile', 'Alemanha', 'Portugal', 'México', 'Noruega'];
  function simular() {
    const N = DB.nomes, um = l => l[Math.floor(Math.random() * l.length)], real = DB.doEvento('olimpiadas')[0];
    const ks = R.embaralhar(R.OLIMPIADAS).slice(0, 9).sort((a, b) => R.OLIMPIADAS.indexOf(a) - R.OLIMPIADAS.indexOf(b));
    ensaio = ks.map(k => {
      const ti = R.MODALIDADES[k].tipo, vezes = ti === 'dupla' ? 3 : ti === 'individual' ? 2 : 1, equipes = [];
      PAISES.forEach(pais => { for (let n = 1; n <= vezes; n++) equipes.push({ id: `${k}-${pais}-${n}`, nome: ti === 'individual' ? pais : `${pais} ${n}`, pais, rep: null, membros: ti === 'individual' ? [{ nome: `${um(R.MODALIDADES[k].categoria ? N.F : N.H)} ${um(N.N)}`, st: 'ok' }] : [] }); });
      const ordem = R.embaralhar(equipes.map(t => t.id));
      return { id: '', nome: `${R.MODALIDADES[k].nome}, simulação`, modalidade: k, evento: 'olimpiadas', categoria: 'Resultado inventado', ranking: real ? real.ranking : R.PONTOS_RANKING, resto: real ? real.resto : R.PONTOS_RESTO,
        etapas: [{ data: DB.dia(0), equipes, cfg: { sistema: 'chegada' }, sorteio: { grupos: [ordem] }, saidas: ordem, res: {} }] };
    });
  }
  const anos = () => [...new Set(DB.doEvento('olimpiadas').map(c => c.etapas[0].data.slice(0, 4)))].sort().reverse();
  const MED = [['ouro', 'Ouro'], ['prata', 'Prata'], ['bronze', 'Bronze']];
  const tabMedalhas = (l, n) => h`<section class="grupo"><h3>Medalhas</h3>${l.length ? h`<div class="rola"><table><thead><tr><th>#</th><th class="esq">País</th>${MED.map(([c, t]) => h`<th><i class="med ${c}" role="img" aria-label="${t}" title="${t}"></i></th>`)}<th>Total</th></tr></thead><tbody>${l.slice(0, n).map(x => h`<tr><td>${x.pos}</td><td class="esq"><b>${x.pais}</b></td>${x.med.map(q => h`<td>${q}</td>`)}<td><b>${x.med[0] + x.med[1] + x.med[2]}</b></td></tr>`)}</tbody></table></div>` : h`<p class="nota">Nenhuma medalha ainda.</p>`}</section>`;
  const tabPontos = (l, n) => h`<section class="grupo"><h3>Pontuação</h3>${l.length ? h`<div class="rola"><table><thead><tr><th>#</th><th class="esq">País</th><th>Pontos</th></tr></thead><tbody>${l.slice(0, n).map(x => h`<tr><td>${x.pos}</td><td class="esq"><b>${x.pais}</b></td><td><b>${x.p}</b></td></tr>`)}</tbody></table></div>` : h`<p class="nota">Nenhum ponto ainda.</p>`}</section>`;
  /* na tela inicial: os cinco primeiros */
  function resumo() { const q = contas('', anos()[0]); return q.provas.length ? h`<section><h2>Quadro das Olimpíadas</h2><div class="grupos">${tabMedalhas(q.medalhas, 5)}${tabPontos(q.pontos, 5)}</div><p><a class="b claro" href="#/quadro">Ver quadro completo</a></p></section>` : ''; }
  function telaQuadro(k, ano) {
    const adm = T.eu().admin, sim = adm && ensaio, A = sim ? [] : anos(); k = R.OLIMPIADAS.includes(k) ? k : ''; ano = A.includes(ano) ? ano : A[0];
    const q = contas(k, ano, sim), mods = R.OLIMPIADAS.filter(x => q.provas.some(p => p.b === x)), nome = x => R.MODALIDADES[x].nome;
    const filtro = h`<div class="dois">${campo('Modalidade', h`<select id="q-mod" data-quadro><option value="geral">Geral, todas as modalidades</option>${R.OLIMPIADAS.map(x => h`<option value="${x}" ${cru(x === k ? 'selected' : '')}>${nome(x)}</option>`)}</select>`)}${A.length > 1 ? campo('Ano', h`<select id="q-ano" data-quadro>${A.map(x => h`<option ${cru(x === ano ? 'selected' : '')}>${x}</option>`)}</select>`) : ''}</div>`;
    const faixa = sim ? h`<div class="sim"><p><b>Isto é uma simulação.</b> Países, medalhas e pontos são inventados. Nada é salvo e os associados não veem.</p><div class="acoes"><button class="b mini" data-ac="quadro-sim">Sortear outros resultados</button><button class="b claro mini" data-ac="quadro-sair">Sair da simulação</button></div></div>` : '';
    return h`${k ? T.voltar(`#/quadro/geral${ano ? '/' + ano : ''}`, 'escura', 'Quadro geral') : ''}<h1>${k ? `Quadro de ${nome(k)}` : 'Quadro das Olimpíadas'}</h1>${faixa}${filtro}
      ${!q.provas.length ? vazio(k ? `Nenhum torneio de ${nome(k)} terminou ainda.` : 'O quadro começa quando o primeiro torneio das Olimpíadas terminar.') : h`<p class="nota">${k ? nome(k) : T.pl(q.provas.length, 'torneio terminado', 'torneios terminados')}. Todas as inscrições de um país somam para ele.</p>
      <div class="grupos">${tabMedalhas(q.medalhas)}${tabPontos(q.pontos)}</div>
      ${k ? q.provas.map(p => h`<section><h2>${sim ? p.c.nome : h`<a href="#/c/${p.c.id}/0/colocacao">${p.c.nome}</a>`}</h2><p class="nota">${p.c.categoria}</p><ol class="coloc">${p.l.map(x => h`<li class="l${x.l}"><b class="num">${x.l}º</b><span>${x.nome}</span><em>${T.pl(x.p, 'ponto', 'pontos')}</em></li>`)}</ol></section>`)
        : h`<section><h2>Pontos por modalidade</h2><div class="rola ranking" tabindex="0" role="group" aria-label="Pontos por modalidade, role para o lado"><table><thead><tr><th>#</th><th class="esq fixa">País</th><th>Total</th>${mods.map(x => h`<th><a href="#/quadro/${x}${ano ? '/' + ano : ''}">${nome(x)}</a></th>`)}</tr></thead><tbody>${q.pontos.map(x => h`<tr><td>${x.pos}</td><th scope="row" class="esq fixa">${x.pais}</th><td class="tot">${x.p}</td>${mods.map(y => x.por[y] === undefined ? h`<td class="sem">–</td>` : h`<td>${x.por[y]}</td>`)}</tr>`)}</tbody></table></div></section>`}
      ${adm && !sim ? h`<div class="acoes"><button class="b claro" data-ac="baixar" data-r="quadro" data-de="${ano}">Baixar em PDF</button></div>` : ''}`}
      ${adm && !sim ? h`<section class="bloco"><h2>Simulação</h2><p>Veja como o quadro fica com várias modalidades terminadas. Os resultados são inventados e nada é salvo.</p><div class="acoes"><button class="b claro" data-ac="quadro-sim">Simular quadro</button></div></section>` : ''}`;
  }
  const JEITO = { individual: 'Individual', dupla: 'Em duplas', equipe: 'Por equipes' };
  function formulario(k, m) {
    const d = DB.dia(30), cat = m.categoria, tipos = m.tipos || [m.tipo], eq = R.MODALIDADES[tipos.includes('equipe') ? R.chaveDe(k, 'equipe') : k];
    return h`<form data-form="iniciar" class="estreito">
      ${campo('Nome', h`<input name="nome" maxlength="60" value="${`${m.nome}, Olimpíadas ${d.slice(0, 4)}`}" required>`)}
      ${tipos.length > 1 ? h`<fieldset class="escolha"><legend>Como vai ser a disputa?</legend>${tipos.map((t, i) => h`<label><input type="radio" name="modalidade" value="${R.chaveDe(k, t)}" ${cru(i ? '' : 'checked')}><span><b>${JEITO[t]}</b></span></label>`)}</fieldset>` : h`<input type="hidden" name="modalidade" value="${k}">`}
      <div class="dois">${campo('Categoria', h`<select name="categoria" required><option value="">Escolha</option>${['Masculino', 'Feminino', 'Misto / livre'].map(x => h`<option ${cru(x === cat ? 'selected' : '')}>${x}</option>`)}</select>`)}
      ${tipos.includes('equipe') ? h`<div data-se="max" ${cru(tipos[0] === 'equipe' ? '' : 'hidden')}>${campo('Máximo de atletas por equipe', h`<input name="max" type="number" min="1" max="40" value="${eq.max}" inputmode="numeric">`)}</div>` : ''}</div>
      ${campo('Máximo de inscrições por país', h`<input name="porPais" type="number" min="1" max="40" value="${m.tipo === 'dupla' ? 3 : ''}" inputmode="numeric">`, 'Exemplo: 3 permite Brasil 1, Brasil 2 e Brasil 3. Deixe vazio para não ter limite.')}
      ${campo('Local', cru('<input name="local" maxlength="80" required>'), 'Exemplo: Ginásio principal')}
      <div class="dois">${campo('Data de início', h`<input name="data" type="date" value="${d}" required>`)}${campo('Inscrições até', h`<input name="inscAte" type="date" value="${DB.dia(20)}" required>`)}</div>
      ${campo('Regulamento resumido', cru('<textarea name="regras" rows="3" maxlength="400"></textarea>'), 'Opcional. Aparece para quem vai se inscrever.')}
      <p class="erro" role="alert"></p><button class="b">Iniciar torneio</button></form>`;
  }
  g.Olimpiadas = { tela, telaModalidade, telaQuadro, contas, base, simular, sairSimulacao() { ensaio = null; } };
})(window);
