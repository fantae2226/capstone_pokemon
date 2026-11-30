import express from 'express';
import cors from 'cors';
import { randomInt } from 'crypto';
import supabase from './supabaseClient.ts';
import supabaseAdmin from './supabaseAdmin.ts';
import  makeVerifierClient  from './supabaseVerifier.ts';
import { validateEmail, validatePassword} from './src/lib/validation.ts'
import { error } from 'console';


const PORT = process.env.PORT ?? 8000;
const app = express();



app.use(cors({ origin: ['http://localhost:5173', process.env.FRONTEND_URL ?? ''] })) 
app.use(express.json())  

//test methid
app.get('/', (req, res) => {
    res.json({ message: 'Hello, World!' });
});


/**
 * USER DATA CALLS
 */

//signup user to supabase database. Logs data in both Auth and users tables
app.post('/signup', async (req, res) => {
    const { username, email, password, confirmPass } = req.body;

     //the frontend checks these too, but anyone can call this route directly, so check again here
    const inputError = validateEmail(email ?? '') || validatePassword(password ?? '');
    if (inputError) {
        return res.status(400).json({ message: 'Signup failed', error: inputError });
    }
    
    //supabase auth creates user and hashes password
    const {data, error} = await supabase.auth.signUp({
        email: email,
        password: password
    });

    if (error) {
        console.error('Error signing up:', error);
        return res.status(400).json({ message: 'Signup failed', error: error.message });
    }
    console.log('Auth user created: ', data.user?.id);

    //insert data into users table
    const {error: insertError} = await supabase
        .from('users')
        .insert({
            id: data.user?.id,
            username: username,
            email: email
        });

    if (insertError) {
        console.error('Error inserting user data:', insertError);
        return res.status(400).json({ message: 'Signup failed', error: insertError.message });
    }

    // console.log('Signup attempt:', { username, email, password });
    res.json({ message: 'Signup successful' });
});


//edits old username into new username submited by client
app.patch('/user/username', async(req, res) => {
    //verify the user is logged in
    
    //Bearer is a default header that comes before token in Supabase, thus it needs to be cleansed off the token
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) {
        return res.status(401).json({error: "Not logged in"});
    }

    //check if session is a valid one
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user){
        return res.status(401).json({ error: "Invalid session"});
    }

    //check if username meets minimum criteria
    const { username } = req.body;
    if(typeof username !== 'string' || username.trim().length < 3) {
        return res.status(400).json({error: 'Username must be at least 3 characters long.'});
    }
    const cleanedData = username.trim();

    //update user row
    const { error } = await supabaseAdmin
        .from('users')
        .update({username: cleanedData})
        .eq('id', user.id);

    //send error if username failed to update
    if(error){
        console.error('Error updating username:', error);
        return res.status(400).json({error: error.message});
    }

    //send json data
    res.json({username: cleanedData})
});


//updates old email and/or password
app.patch('/user/credentials', async (req,res ) => {
    //verify user is logged in
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
        return res.status(401).json({ error: 'Not logged in.' });
    }
    
    //check if session is valid
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user){
        return res.status(401).json({ error: 'Invalid session' });
    }
    //check what the user is attempting to update
    const { currentPassword, newEmail, newPassword } = req.body;

    const cleanEmail = typeof newEmail === 'string' ? newEmail.trim().toLowerCase() : '';
    const emailChanging = cleanEmail !== '' && cleanEmail !== user.email?.toLowerCase();
    const passwordChanging = typeof newPassword === 'string' && newPassword.length > 0;

    if(!emailChanging && !passwordChanging) {
        return res.status(400).json({ error: 'Nothing to change' });
    }

    if(typeof currentPassword !== 'string' || currentPassword === ''){
        return res.status(400).json({ error: 'Current password required' });
    }

    if(emailChanging){
        const emailError = validateEmail(cleanEmail);
        if (emailError) return res.status(400).json({ error: emailError });
    }

    if(passwordChanging) {
        const passwordError = validatePassword(newPassword);
        if (passwordError) return res.status(400).json({ error: passwordError });
    }

    //check if current password is correct
    const { error: verifyError } = await makeVerifierClient().auth.signInWithPassword({
        email: user.email!,
        password: currentPassword
    });
    if(verifyError){
        return res.status(403).json({ error: 'Current password is incorrect' });
    }
    
    //update supababse auth
    const updates: { email?: string; password?: string; email_confirm?: boolean } = {};
    if(emailChanging) {
        updates.email = cleanEmail;
        updates.email_confirm = true;
    }
    if(passwordChanging) {
        updates.password = newPassword;
    }

    const {error: updateError } = await supabaseAdmin.auth.admin.updateUserById(user.id, updates);
    if(updateError){
        console.error('Error updating credentials:', updateError);
        return res.status(400).json({ error: updateError.message });
    }

    //update users table to sync with Subabase Auth
    if(emailChanging){
        const { error: tableError } = await supabaseAdmin
            .from('users')
            .update({email: cleanEmail })
            .eq('id', user.id);

        if(tableError) {
            console.error('Auth email changed but users table update failed:', tableError);
        }
    }

    //sign user out of all sessions
    await supabaseAdmin.auth.admin.signOut(token);

    res.json({ message: 'Credentials updated. Please sign in again' });
});


/**
 * POKEMON DATA CALLS
 */

//creates new empty team for logged in user if requested
app.post('/teams', async(req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) return res.status(401).json({error:'Not Logged In'});

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user) return res.status(401).json({error:'Invalid Session'});

    const now = new Date().toISOString();
    const {data, error} = await supabaseAdmin
        .from('teams')
        .insert({
            user_id: user.id,
            name: 'New Team',
            created_at: now,
            updated_at: now
        })
        .select()
        .single();
    
    if(error){
        console.error('Error creating team: ', error);
        return res.status(400).json({error: error.message});
    }

    res.json(data);
});


//get teams owned by logged in user
app.get('/teams', async (req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) return res.status(401).json({error:'Not Logged In'});

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user) return res.status(401).json({error:'Invalid Session'});

    const {data, error} = await supabaseAdmin
        .from('teams')
        .select('*, team_pokemon(slot, species_id, shiny, gender)')
        .eq('user_id', user.id)
        .order('updated_at', {ascending: false});
    
    if(error){
        console.error('Error getting team: ', error);
        return res.status(400).json({error: error.message});
    }

    res.json(data);
});

//deletes one of the logged in user's teams
app.delete('/teams/:id', async(req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) return res.status(401).json({error:'Not Logged In'});

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user) return res.status(401).json({error:'Invalid Session'});

    const {data, error} = await supabaseAdmin
        .from('teams')
        .delete()
        .eq('id', req.params.id)
        .eq('user_id', user.id)
        .select();
    
    if(error){
        console.error('Error deleting team: ', error);
        return res.status(400).json({error: error.message});
    }

    //nothing deleted means the team doesn't exist or belongs to someone else
    if(!data || data.length === 0){
        return res.status(404).json({ error: 'Team not found' });
    }

    res.json({ message: 'Team deleted' });

});

//gets one of the logged in user.s team along with the pokemon
app.get('/teams/:id', async(req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) return res.status(401).json({error:'Not Logged In'});

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user) return res.status(401).json({error:'Invalid Session'});

    const {data, error} = await supabaseAdmin
        .from('teams')
        .select('*, team_pokemon(*)')
        .eq('id', req.params.id)
        .eq('user_id', user.id)
        .single();
    
    if(error || !data){
        return res.status(404).json({ error: 'Team not found' });
    }

    res.json(data);
})


//creates a share code for one of the logged in user's teams, or returns the already existing one if it has it
app.post('/teams/:id/share', async (req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) return res.status(401).json({error: 'Not Logged In'});

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user) return res.status(401).json({error: 'Invalid Session'});

    const { data: team, error: teamError } = await supabaseAdmin
        .from('teams')
        .select('id, share_code')
        .eq('id', req.params.id)
        .eq('user_id', user.id)
        .single();
    if(teamError || !team){
        return res.status(404).json({error: 'Team not found'});
    }

    //if we made the team code already, just send it back
    if(team.share_code){
        return res.json({share_code : team.share_code});
    }

    //try a few times in case random code is taken by another team
    for(let attempt = 0; attempt < 5; attempt++){
        const code = String(randomInt(0, 1_000_000_000_000)).padStart(12, '0');
        const {error} = await supabaseAdmin
            .from('teams')
            .update({share_code: code})
            .eq('id', team.id);
        
        if(!error) return res.json({share_code: code});

        //23505 = unique violation meaning code was taken, if its not this error than its a real error we need to break out of the loop for
        if(error.code !== '23505'){
            console.error('Error creating share code: ', error);
            return res.status(400).json({error: error.message});
        }
    }

    res.status(500).json({error: 'Could not create a share code'});
});

//copies a shared team (and its pokemon) into the logged in user's team
app.post('/teams/import', async (req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) return res.status(401).json({error: 'Not Logged In'});

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user) return res.status(401).json({error: 'Invalid Session'});

    //strip spaces/dashes so "1234 5678 9101" works too
    const code = String(req.body.code ?? '').replace(/\D/g, '');
    if(!/^\d{12}$/.test(code)){
        return res.status(400).json({error: 'Share codes are 12 digits'});
    }

    const {data: original, error: findError} = await supabaseAdmin
        .from('teams')
        .select('name, team_pokemon(*)')
        .eq('share_code', code)
        .single();
    if(findError || !original){
        return res.status(404).json({error: 'No team has that code'});
    }

    const now = new Date().toISOString();
    const {data: newTeam, error: createError} = await supabaseAdmin
        .from('teams')
        .insert({
            user_id: user.id,
            name: original.name,
            created_at: now,
            updated_at: now
        })
        .select()
        .single();
    
    if(createError || !newTeam){
        console.error('Error importing team: ', createError);
        return res.status(400).json({error: createError?.message ?? 'Could not import team'}); 
    }

    //same pokemon rows, but pointing at the new team (drop the old row id + team id)
    const rows = (original.team_pokemon ?? []).map( ({id, team_id, ...rest}: any) => ({
        ...rest,
        team_id: newTeam.id
    }));

    if(rows.length > 0){
        const {error: copyError} = await supabaseAdmin.from('team_pokemon').insert(rows);
        if(copyError){
            //don't leave an empty half-imported team behind to cause errors later
            await supabaseAdmin.from('teams').delete().eq('id', newTeam.id);
            console.error('Error copying pokemon: ', copyError);
            return res.status(400).json({error: copyError.message});
        }
    }

    res.json({...newTeam, team_pokemon: rows});
})


//checks an evs object: each stat 0-252, total 510 max. missing evs count as all 0
const EV_KEYS = ['hp', 'atk', 'def', 'spatk', 'spdef', 'spe'];
function validEvs(evs: any){
    if(evs == null) return true;
    const values = EV_KEYS.map(key => evs[key] ?? 0);
    return values.every(v => Number.isInteger(v) && v >= 0 && v <= 252)
        && values.reduce((sum, v) => sum + v, 0) <= 510;
}

//saves a team's name and all its pokemon in one go
app.put('/teams/:id', async (req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token) {
        return res.status(401).json({ error: 'Not logged in' });
    }

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user){
        return res.status(401).json({ error: 'Invalid session' });
    }

    const {name,pokemon} = req.body;
    if(typeof name !== 'string' || name.trim().length === 0){
        return res.status(400).json({error: 'Team name is required'});
    }

    const validPokemon = Array.isArray(pokemon)
    && pokemon.length <= 6 //are 6 or less pokemon being sent
    && pokemon.every((p: any) =>
        Number.isInteger(p.slot) && p.slot >= 0 && p.slot <= 5 && Number.isInteger(p.species_id) //are the slots between 0-5, and is slot and species id an int
        && (p.level == null || (Number.isInteger(p.level) && p.level >= 1 && p.level <= 100))
        && (p.gender == null || p.gender === 'male' || p.gender === 'female')
        && validEvs(p.evs))
    && new Set(pokemon.map((p: any) => p.slot)).size === pokemon.length; //did any two or more pokemon claim the same slot

    if(!validPokemon){
        return res.status(400).json({error:'Invalid Pokemon Data'});
    }

    //double chcek team is owned by logged in user
    const {data: team, error: teamError} = await supabaseAdmin
        .from('teams')
        .select('id')
        .eq('id', req.params.id)
        .eq('user_id', user.id)
        .single();
    if(teamError || !team){
        return res.status(404).json({error:'Team not found'});
    }

    const rows = pokemon.map((p: any) => ({
        team_id: req.params.id,
        slot: p.slot,
        species_id: p.species_id,
        item: p.item ?? null,
        move1: p.moves?.[0] ?? null,
        move2: p.moves?.[1] ?? null,
        move3: p.moves?.[2] ?? null,
        move4: p.moves?.[3] ?? null,
        nature: p.nature ?? 'serious',
        ability: p.ability ?? null,
        gender: p.gender ?? null,
        shiny: p.shiny === true,
        level: p.level ?? 50,
        ev_hp: p.evs?.hp ?? 0,
        ev_atk: p.evs?.atk ?? 0,
        ev_def: p.evs?.def ?? 0,
        ev_spa: p.evs?.spatk ?? 0,
        ev_spd: p.evs?.spdef ?? 0,
        ev_spe: p.evs?.spe ?? 0
    }));

    //insert new slots / update existing ones (unique on team_id + slot)
    if(rows.length > 0){
        const {error: upsertError} = await supabaseAdmin
            .from('team_pokemon')
            .upsert(rows, {onConflict: 'team_id,slot'});
        if(upsertError){
            console.error('Error saving pokemon:', upsertError);
            return res.status(400).json({error: upsertError.message});
        }
    }

    //remove pokemon from any slot the user emptied
    let removeQuery = supabaseAdmin.from('team_pokemon').delete().eq('team_id', req.params.id);
    if(rows.length > 0){
        removeQuery = removeQuery.not('slot', 'in', `(${rows.map((r: any) => r.slot).join(',')})`);
    }

    const {error: removeError} = await removeQuery;
    if(removeError){
        console.error('Error removing pokemon:', removeError);
        return res.status(400).json({error: removeError.message});
    }

    //update the name and the modified date
    const {error: updateError} = await supabaseAdmin
        .from('teams')
        .update({ name: name.trim(), updated_at: new Date().toISOString() })
        .eq('id', req.params.id);
    
    if(updateError){
        console.error('Error updating team:', updateError);
        return res.status(400).json({error: updateError.message});
    }

    res.json({message: 'Team Saved'});
});


/**
 * STATS CALLS
 */

//top 10 most used pokemon across every team. public lookup so no login needed
app.get('/stats/most-used', async (req, res) => {
    const {data: rows, error} = await supabaseAdmin
        .from('team_pokemon')
        .select('team_id, species_id');
    
    if(error){
        console.error('Error loading usage: ', error);
        return res.status(400).json({error: 'Could not load usage stats'});
    }

    //which teams each species is on (its a Set so that we don't double count teams with multiple of the same pokemon)
    const teamsBySpecies = new Map<number, Set<string>>();
    //only count teams with pokemon so empty teams dont contribute to usage stats
    const teamsWithPokemon = new Set<string>();

    (rows ?? []).forEach(row => {
        teamsWithPokemon.add(row.team_id);
        if(!teamsBySpecies.has(row.species_id)){
            teamsBySpecies.set(row.species_id, new Set());
        }
        teamsBySpecies.get(row.species_id)!.add(row.team_id);
    });

    const totalTeams = teamsWithPokemon.size;

    const top = [...teamsBySpecies.entries()]
        .map( ([species_id, teams]) => ({species_id, teams: teams.size}))
        .sort((a, b) => b.teams - a.teams || a.species_id - b.species_id)
        .slice(0,10)
        .map((p, i) => ({
            rank: i + 1,
            species_id: p.species_id,
            teams: p.teams,
            usage: Math.round(p.teams / totalTeams * 1000) / 10
        }));
    
    res.json({total_teams: totalTeams, pokemon: top});
})



/**
 * ADMIN CALLS
 */

//true if this user is an admin AND the work id they gave matches theirs
async function workIdMatches(userId: string, workId: unknown){
    const given = String(workId ?? '').trim();
    if(given === '') return false;

    const {data: row} = await supabaseAdmin
        .from('users')
        .select('work_id')
        .eq('id', userId)
        .single();
    
    return row?.work_id != null && String(row.work_id) === given;
}

//runs at the start of every admin route. returns the admin user, or sends the error response itself and returns null
async function requireAdmin(req: express.Request, res: express.Response){
    const token = req.headers.authorization?.replace('Bearer ', '');
    if(!token){
        res.status(401).json({error: 'Not Logged In'});
        return null;
    }

    const { data: {user}, error: authError } = await supabaseAdmin.auth.getUser(token);
    if(authError || !user){
        res.status(401).json({error: 'Invalid Session'});
        return null;
    }

    if(!(await workIdMatches(user.id, req.headers['x-work-id']))){
        res.status(403).json({error: 'Admin access only'});
        return null;
    }

    return user;
}

//admin login: checks email + password + work id. only hands out a session if all three are right
app.post('/admin/login', async (req, res) => {
    const { email, password, workId } = req.body;
    const fail = () => res.status(401).json({error: 'Invalid credentials'});

    if(typeof email !== 'string' || typeof password !== 'string') return fail();

    const { data, error } = await makeVerifierClient().auth.signInWithPassword({
        email: email.trim(),
        password: password
    });

    if(error || !data.session) return fail();

    if(!(await workIdMatches(data.user.id, workId))){
        //password was right but work id was not -> kill session we just made
        await supabaseAdmin.auth.admin.signOut(data.session.access_token);
        return fail();
    }

    res.json({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token
    });
});

//lets the frontend check if the current seesion is still a valid admin (used by the route guard)
app.get('/admin/me', async (req, res) => {
    const admin = await requireAdmin(req, res); 
    if(!admin) return;

    res.json({id: admin.id, email: admin.email});
});

//all users with team counts and member-since dates
app.get('/admin/users', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if(!admin) return;

    const {data: users, error: usersError} = await supabaseAdmin
        .from('users')
        .select('id, username, email, work_id');
    
    const {data: teams, error: teamsError} = await supabaseAdmin
        .from('teams')
        .select('user_id');
    
    const {data: authData, error: listError} = await supabaseAdmin.auth.admin.listUsers({perPage: 1000});

    if(usersError || teamsError || listError){
        console.error('Error loading users: ', usersError ?? teamsError ?? listError);
        return res.status(400).json({error: 'Could not load users'});
    }

    //count teams per user id
    const teamCounts: Record<string, number> = {};
    (teams ?? []).forEach(t => {
        teamCounts[t.user_id] = (teamCounts[t.user_id] ?? 0) + 1;
    });

    //member since lives in supabase auth, not the users table
    const joined = new Map(authData.users.map(u => [u.id, u.created_at]));

    res.json((users ?? []).map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        is_admin: u.work_id != null,
        member_since: joined.get(u.id) ?? null,
        team_count: teamCounts[u.id] ?? 0
    })));
});

//one user's info + all their teams (with sprite data, same shape as GET /teams)
app.get('/admin/users/:id/teams', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if(!admin) return;

    const {data: profile, error: profileError} = await supabaseAdmin
        .from('users')
        .select('id, username, email, work_id')
        .eq('id', req.params.id)
        .single();
    
    if(profileError || !profile){
        return res.status(404).json({error: 'User not found'});
    }

    const {data: teams, error} = await supabaseAdmin
        .from('teams')
        .select('*, team_pokemon(slot, species_id, shiny, gender)')
        .eq('user_id', req.params.id)
        .order('updated_at', {ascending: false});
    
    if(error){
        console.error('Error getting user teams: ', error);
        return res.status(400).json({error: error.message});
    }

    res.json({
        user: {
            id: profile.id,
            username: profile.username,
            email: profile.email,
            is_admin: profile.work_id != null
        },
        teams
    });
});


//delets a (non-admin) user. cascades remove their users row, teams, and team pokemon
app.delete('/admin/users/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if(!admin) return;

    const {data: target, error: targetError} = await supabaseAdmin
        .from('users')
        .select('work_id')
        .eq('id', req.params.id)
        .single();
    if(targetError || !target){
        return res.status(404).json({error: 'User not found'});
    }

    //blocks deleting other admins and yourself since you have to be an admin to access this route
    if(target.work_id != null){
        return res.status(403).json({error: 'Admins cannot be deleted'});
    }

    const {error} = await supabaseAdmin.auth.admin.deleteUser(req.params.id);
    if(error){
        console.error('Error deleting user: ', error);
        return res.status(400).json({error: error.message});
    }

    res.json({message: 'User deleted'});
});

//deletes any team (no owner check, admin only)
app.delete('/admin/teams/:id', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if(!admin) return;
    
    const {data, error} = await supabaseAdmin
        .from('teams')
        .delete()
        .eq('id', req.params.id)
        .select();
    if(error){
        console.error('Error deleting team: ', error);
        return res.status(400).json({error: error.message});
    }

    if(!data || data.length === 0){
        return res.status(404).json({error: 'Team not found'});
    }

    res.json({message: 'Team deleted'});
});

//starts server on backend port
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
