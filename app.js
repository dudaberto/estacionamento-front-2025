const url = "https://22-08-estac.vercel.app";

// Estado da aplicação
let veiculos = [];
let estadias = [];
let editMode = false;
let currentEstadiaId = null;

// Inicialização da aplicação
document.addEventListener('DOMContentLoaded', function () {
    initApp();
});

function initApp() {
    updateCurrentDate();
    carregarVeiculosDoLocalStorage(); // Carrega primeiro do localStorage
    carregarEstadiasDoLocalStorage();
    atualizarEstatisticas();
    setupEventListeners();
    
    // Depois tenta sincronizar com a API
    sincronizarVeiculosComAPI();
}

// Sincronizar veículos com a API
function sincronizarVeiculosComAPI() {
    fetch(url + "/veiculos")
        .then(response => {
            if (!response.ok) {
                throw new Error('Erro ao carregar veículos da API');
            }
            return response.json();
        })
        .then(data => {
            console.log("Veículos carregados do servidor:", data);
            if (data && Array.isArray(data)) {
                // Mesclar veículos: mantém os locais e adiciona os novos da API
                const veiculosApi = data;
                const veiculosMesclados = [...veiculos];
                
                veiculosApi.forEach(veiculoApi => {
                    const existeLocal = veiculosMesclados.some(v => v.id === veiculoApi.id);
                    if (!existeLocal) {
                        veiculosMesclados.push(veiculoApi);
                    }
                });
                
                veiculos = veiculosMesclados;
                salvarVeiculosNoLocalStorage();
                renderizarVeiculos();
                atualizarEstatisticas();
            }
        })
        .catch(error => {
            console.error("Erro ao carregar veículos do servidor:", error);
            // Continua com os veículos do localStorage se a API falhar
            showToast('Usando dados locais. API indisponível.', 'info');
        });
}

// Atualizar data atual
function updateCurrentDate() {
    const now = new Date();
    const options = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    document.getElementById('current-date').textContent = now.toLocaleDateString('pt-BR', options);
}

// Mostrar notificação
function showToast(message, type = 'success') {
    const toastMessage = document.getElementById('toast-message');
    toastMessage.textContent = message;

    const toastHeader = document.querySelector('.toast-header');
    if (type === 'error') {
        toastHeader.classList.add('bg-danger', 'text-white');
    } else {
        toastHeader.classList.remove('bg-danger', 'text-white');
    }

    const toast = new bootstrap.Toast(document.getElementById('liveToast'));
    toast.show();
}

// Configurar event listeners
function setupEventListeners() {
    // Veículos
    document.getElementById('btn-salvar-veiculo').addEventListener('click', salvarVeiculo);
    document.getElementById('btn-buscar-veiculo').addEventListener('click', buscarVeiculo);

    // Estadias
    document.getElementById('btn-salvar-estadia').addEventListener('click', salvarEstadia);
    document.getElementById('btn-buscar-estadia').addEventListener('click', buscarEstadia);
    document.getElementById('filter-ativas').addEventListener('change', filtrarEstadiasAtivas);

    // Limpar formulários ao fechar modais
    document.getElementById('veiculoModal').addEventListener('hidden.bs.modal', resetVeiculoForm);
    document.getElementById('estadiaModal').addEventListener('hidden.bs.modal', resetEstadiaForm);
}

// Funções para Veículos
function carregarVeiculosDoLocalStorage() {
    const veiculosSalvos = localStorage.getItem('veiculos');
    if (veiculosSalvos) {
        try {
            veiculos = JSON.parse(veiculosSalvos);
            renderizarVeiculos();
        } catch (error) {
            console.error('Erro ao carregar veículos do localStorage:', error);
            veiculos = [];
        }
    }
}

function salvarVeiculosNoLocalStorage() {
    localStorage.setItem('veiculos', JSON.stringify(veiculos));
}

// Enviar veículo para a API
function enviarVeiculoParaAPI(veiculo, isNew = true) {
    const method = isNew ? "POST" : "PUT";
    const apiUrl = isNew ? url + "/veiculos" : url + "/veiculos/" + veiculo.id;
    
    return fetch(apiUrl, {
        method: method,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(veiculo)
    })
        .then(response => {
            if (!response.ok) {
                throw new Error('Erro na resposta da API');
            }
            return response.json();
        })
        .then(data => {
            console.log("Veículo salvo no servidor:", data);
            return data;
        })
        .catch(error => {
            console.error("Erro ao salvar veículo no servidor:", error);
            throw error;
        });
}

function salvarVeiculo() {
    const placa = document.getElementById('placa').value;
    const proprietario = document.getElementById('proprietario').value;
    const modelo = document.getElementById('modelo').value;
    const marca = document.getElementById('marca').value;
    const tipo = document.getElementById('tipo').value;
    const cor = document.getElementById('cor').value;
    const ano = document.getElementById('ano').value;
    const telefone = document.getElementById('telefone').value;
    const veiculoId = document.getElementById('veiculo-id').value;

    // Validação básica
    if (!placa || !proprietario || !modelo || !marca || !tipo || !telefone) {
        showToast('Preencha todos os campos obrigatórios!', 'error');
        return;
    }

    const isEditing = !!veiculoId;
    const placaNormalizada = placa.toUpperCase();

    // Verificar se a placa já existe (apenas para novos veículos)
    if (!isEditing && veiculos.some(veiculo => veiculo.placa === placaNormalizada)) {
        showToast('Já existe um veículo cadastrado com esta placa!', 'error');
        return;
    }

    const veiculoData = {
        placa: placaNormalizada,
        proprietario,
        modelo,
        marca,
        tipo,
        cor,
        ano,
        telefone,
        dataCadastro: new Date().toISOString()
    };

    // Se estiver editando, manter o ID original
    if (isEditing) {
        veiculoData.id = parseInt(veiculoId);
    } else {
        veiculoData.id = Date.now();
    }

    // Primeiro salva localmente para garantir persistência
    if (isEditing) {
        const index = veiculos.findIndex(v => v.id === veiculoData.id);
        if (index !== -1) {
            veiculos[index] = veiculoData;
        }
    } else {
        veiculos.push(veiculoData);
    }
    
    salvarVeiculosNoLocalStorage();
    renderizarVeiculos();
    atualizarEstatisticas();
    
    // Fechar o modal
    const modal = bootstrap.Modal.getInstance(document.getElementById('veiculoModal'));
    modal.hide();

    // Tentar salvar na API em segundo plano
    enviarVeiculoParaAPI(veiculoData, !isEditing)
        .then(veiculoSalvo => {
            // Atualizar com dados da API se necessário
            const index = veiculos.findIndex(v => v.id === veiculoSalvo.id);
            if (index !== -1) {
                veiculos[index] = veiculoSalvo;
                salvarVeiculosNoLocalStorage();
                renderizarVeiculos();
            }
            showToast(`Veículo ${isEditing ? 'atualizado' : 'cadastrado'} com sucesso!`);
        })
        .catch(error => {
            // Já salvou localmente, apenas mostra aviso
            console.warn('API indisponível, dados salvos localmente:', error);
            showToast(`Veículo ${isEditing ? 'atualizado' : 'cadastrado'} localmente (API offline)!`, 'info');
        });
}

function renderizarVeiculos() {
    const tbody = document.getElementById('veiculos-table-body');
    tbody.innerHTML = '';

    if (veiculos.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted">Nenhum veículo cadastrado</td>
            </tr>
        `;
        return;
    }

    veiculos.forEach(veiculo => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${veiculo.placa}</td>
            <td>${veiculo.proprietario}</td>
            <td>${veiculo.modelo}</td>
            <td>${veiculo.marca}</td>
            <td>${veiculo.tipo}</td>
            <td>${veiculo.telefone}</td>
            <td>
                <button class="btn btn-sm btn-warning me-1" onclick="editarVeiculo(${veiculo.id})">
                    <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="excluirVeiculo(${veiculo.id})">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function buscarVeiculo() {
    const termo = document.getElementById('search-veiculo').value.toLowerCase();

    if (!termo) {
        renderizarVeiculos();
        return;
    }

    const veiculosFiltrados = veiculos.filter(veiculo =>
        veiculo.placa.toLowerCase().includes(termo) ||
        veiculo.proprietario.toLowerCase().includes(termo) ||
        veiculo.modelo.toLowerCase().includes(termo)
    );

    const tbody = document.getElementById('veiculos-table-body');
    tbody.innerHTML = '';

    if (veiculosFiltrados.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted">Nenhum veículo encontrado</td>
            </tr>
        `;
        return;
    }

    veiculosFiltrados.forEach(veiculo => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${veiculo.placa}</td>
            <td>${veiculo.proprietario}</td>
            <td>${veiculo.modelo}</td>
            <td>${veiculo.marca}</td>
            <td>${veiculo.tipo}</td>
            <td>${veiculo.telefone}</td>
            <td>
                <button class="btn btn-sm btn-warning me-1" onclick="editarVeiculo(${veiculo.id})">
                    <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="excluirVeiculo(${veiculo.id})">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function editarVeiculo(id) {
    const veiculo = veiculos.find(v => v.id === id);
    if (!veiculo) return;

    // Preencher o formulário com os dados do veículo
    document.getElementById('veiculo-id').value = veiculo.id;
    document.getElementById('placa').value = veiculo.placa;
    document.getElementById('proprietario').value = veiculo.proprietario;
    document.getElementById('modelo').value = veiculo.modelo;
    document.getElementById('marca').value = veiculo.marca;
    document.getElementById('tipo').value = veiculo.tipo;
    document.getElementById('cor').value = veiculo.cor || '';
    document.getElementById('ano').value = veiculo.ano || '';
    document.getElementById('telefone').value = veiculo.telefone;

    // Alterar o título do modal
    document.getElementById('veiculoModalLabel').textContent = 'Editar Veículo';

    // Abrir o modal
    const modal = new bootstrap.Modal(document.getElementById('veiculoModal'));
    modal.show();
}

function excluirVeiculo(id) {
    if (!confirm('Tem certeza que deseja excluir este veículo?')) {
        return;
    }

    // Primeiro remove localmente
    veiculos = veiculos.filter(veiculo => veiculo.id !== id);
    salvarVeiculosNoLocalStorage();
    renderizarVeiculos();
    atualizarEstatisticas();

    // Depois tenta excluir da API em segundo plano
    fetch(url + "/veiculos/" + id, {
        method: "DELETE"
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Erro ao excluir veículo da API');
        }
        showToast('Veículo excluído com sucesso!');
    })
    .catch(error => {
        console.error("Erro ao excluir veículo do servidor:", error);
        showToast('Veículo excluído localmente (API offline)!', 'info');
    });
}

function resetVeiculoForm() {
    document.getElementById('veiculoForm').reset();
    document.getElementById('veiculo-id').value = '';
    document.getElementById('veiculoModalLabel').textContent = 'Novo Veículo';
}

// Funções para Estadias
function carregarEstadiasDoLocalStorage() {
    const estadiasSalvos = localStorage.getItem('estadias');
    if (estadiasSalvos) {
        try {
            estadias = JSON.parse(estadiasSalvos);
        } catch (error) {
            console.error('Erro ao carregar estadias do localStorage:', error);
            estadias = [];
        }
    }
}

function salvarEstadiasNoLocalStorage() {
    localStorage.setItem('estadias', JSON.stringify(estadias));
}

function salvarEstadia() {
    showToast('Funcionalidade de estadias será implementada em breve!', 'info');
}

function buscarEstadia() {
    showToast('Funcionalidade de buscar estadia será implementada em breve!', 'info');
}

function filtrarEstadiasAtivas() {
    showToast('Funcionalidade de filtrar estadias será implementada em breve!', 'info');
}

function resetEstadiaForm() {
    document.getElementById('estadiaForm').reset();
}

// Atualizar estatísticas
function atualizarEstatisticas() {
    document.getElementById('total-veiculos').textContent = veiculos.length;

    // Para demonstração, vamos definir valores fixos para as outras estatísticas
    document.getElementById('estadias-ativas').textContent = '0';
    document.getElementById('faturamento-hoje').textContent = 'R$ 0,00';
} 