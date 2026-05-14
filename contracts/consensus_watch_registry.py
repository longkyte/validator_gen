import genlayer as gl
from genlayer.types import Address


class ConsensusWatchRegistry(gl.contract.Contract):
    owner: Address
    project_name: str
    dashboard_url: str
    watched_contracts: list[str]

    def __init__(self, project_name: str = "GenLayer Consensus Watch", dashboard_url: str = "local"):
        self.owner = gl.message.sender_address
        self.project_name = project_name
        self.dashboard_url = dashboard_url
        self.watched_contracts = []

    @gl.public.view
    def get_info(self) -> str:
        return self.project_name

    @gl.public.view
    def get_owner(self) -> Address:
        return self.owner

    @gl.public.view
    def get_project_name(self) -> str:
        return self.project_name

    @gl.public.view
    def get_dashboard_url(self) -> str:
        return self.dashboard_url

    @gl.public.view
    def get_watched_contracts(self) -> list[str]:
        return self.watched_contracts

    @gl.public.view
    def is_watched_contract(self, contract_address: str) -> bool:
        return contract_address.lower() in [address.lower() for address in self.watched_contracts]

    @gl.public.write
    def set_dashboard_url(self, dashboard_url: str) -> None:
        self._require_owner()
        self.dashboard_url = dashboard_url

    @gl.public.write
    def add_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        if self.is_watched_contract(contract_address):
            gl.vm.UserError.immediate("Contract is already watched")
        self.watched_contracts.append(contract_address)

    @gl.public.write
    def remove_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        normalized = contract_address.lower()
        next_contracts = [address for address in self.watched_contracts if address.lower() != normalized]
        if len(next_contracts) == len(self.watched_contracts):
            gl.vm.UserError.immediate("Contract is not watched")
        self.watched_contracts = next_contracts

    def _require_owner(self) -> None:
        if gl.message.sender_address != self.owner:
            gl.vm.UserError.immediate("Only the owner can update the registry")
