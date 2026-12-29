import {test} from './fixtures'
import {addReferenceScene,sourceScene,formattedSourceScene} from './retained-sources-scenes'
test.describe.configure({timeout:60000})
test('retained sources: mobile readable source states',async({page})=>sourceScene(page,true))
test('retained sources: mobile added reference',async({page})=>addReferenceScene(page,true))
test('retained sources: mobile formatted reading',async({page})=>formattedSourceScene(page,true))
