import { useState, type SubmitEvent } from "react";
import axios from "axios";
import type { PokemonTeam } from "@/types/pokemon";
import { rowToTeam, authHeader, API } from "@/lib/utils";
import { playSound } from "@/lib/sound";
import './ImportTeamForm.css';


interface ImportTeamFormProps {
    onImported: (team: PokemonTeam) => void; //gets the new copy once the import works
}

//share code box + Import button, used on Browse Teams and the Dashboard
export default function ImportTeamForm({ onImported }: ImportTeamFormProps){
    const [importCode, setImportCode] = useState('');
    const [importError, setImportError] = useState('');

    //function to import a team from a share code
    async function importTeam(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setImportError('');

        try{
            const res = await axios.post(`${API}/teams/import`, {code: importCode}, {headers: await authHeader()});
            onImported(rowToTeam(res.data));
            setImportCode('');
            playSound('select');
        } catch (error){
            playSound('error');
            setImportError(axios.isAxiosError(error) && error.response?.data?.error
            ? error.response.data.error
            : 'Could not import team');
        }
    }

    return (
        <form className="import_form" onSubmit={importTeam}>
            <div className="import_row">
                <input
                    className="import_input"
                    value={importCode}
                    onChange={e => {
                        setImportCode(e.target.value);
                        setImportError(''); //typing again clears the old error
                    }}
                    placeholder="Enter team code"
                    inputMode="numeric"
                    maxLength={14}
                />
                <button type="submit" className="pc-btn" data-sound="none">Import</button>
            </div>
            {importError && <span className="import_error" role="alert">{importError}</span>}
        </form>
    );
}